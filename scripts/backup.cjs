/** Snapshot the verified legacy schema and data without sending rows or secrets to console logs. */
const fs = require("node:fs");
const path = require("node:path");
const { neon } = require("@neondatabase/serverless");
const knownTables = [
  "grocery_items",
  "categories",
  "service_providers",
  "services",
  "provider_services",
  "provider_availability",
  "bookings",
  "reviews",
  "category_translations",
  "service_translations",
  "booking_events",
  "notifications",
  "support_requests",
  "vehicle_jobs",
  "vehicle_events",
  "account_deletions",
  "booking_locations",
  "saved_addresses",
  "provider_work_settings",
  "provider_days_off",
  "api_usage",
  "push_devices",
  "push_outbox",
  "payment_intents",
  "payment_events",
  "payment_refunds",
  "booking_reschedules",
  "favorite_services",
  "homeservice_migrations",
];
const quoteIdentifier = (name) => `"${name.replaceAll('"', '""')}"`;
// Neon returns timestamps as Date objects. Use ISO, never the machine's localized Date.toString().
const literal = (value) =>
  value === null
    ? "NULL"
    : typeof value === "boolean"
      ? String(value)
      : typeof value === "number"
        ? String(value)
        : typeof value === "object" && !(value instanceof Date)
          ? "'" + JSON.stringify(value).replaceAll("'", "''") + "'"
          : `'${(value instanceof Date ? value.toISOString() : String(value)).replaceAll("'", "''")}'`;
async function run() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const sql = neon(process.env.DATABASE_URL);
  const [inventory] = await sql.transaction(
    [
      sql`SELECT table_name FROM information_schema.tables WHERE table_schema='public'`,
    ],
    { readOnly: true },
  );
  if (inventory.some((row) => !knownTables.includes(row.table_name)))
    throw new Error("Untracked table; backup must be reviewed");
  const tables = knownTables.filter((table) =>
    inventory.some((row) => row.table_name === table),
  );
  const journal = JSON.parse(
    fs.readFileSync("drizzle/meta/_journal.json", "utf8"),
  ).entries;
  const ledger = tables.includes("homeservice_migrations")
    ? await sql`SELECT tag,hash FROM homeservice_migrations ORDER BY tag`
    : null;
  const entries = ledger
    ? journal.filter((entry) => ledger.some((row) => row.tag === entry.tag))
    : journal.filter((entry) => entry.idx <= 4);
  if (ledger && ledger.length !== entries.length)
    throw new Error("Untracked migration");
  if (ledger)
    for (const row of ledger)
      if (
        require("node:crypto")
          .createHash("sha256")
          .update(fs.readFileSync(`drizzle/${row.tag}.sql`))
          .digest("hex") !== row.hash
      )
        throw new Error("Migration checksum mismatch");
  const results = await sql.transaction(
    tables.map((table) => sql.query(`SELECT * FROM ${quoteIdentifier(table)}`)),
    { readOnly: true, isolationLevel: "RepeatableRead" },
  );
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = path.resolve(".work", "backups", `before-craftly-${stamp}`);
  fs.mkdirSync(path.dirname(base), { recursive: true });
  fs.writeFileSync(
    `${base}.json`,
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        baseline: entries.at(-1).tag,
        tables: Object.fromEntries(
          tables.map((table, index) => [table, results[index]]),
        ),
      },
      null,
      2,
    ),
  );
  const schema =
    entries
      .map((entry) =>
        fs
          .readFileSync(`drizzle/${entry.tag}.sql`, "utf8")
          .replaceAll("--> statement-breakpoint", "\n"),
      )
      .join("\n") +
    (ledger
      ? "\nCREATE TABLE homeservice_migrations(tag text PRIMARY KEY,hash text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now());\n"
      : "");
  // Content migrations seed catalog rows. Clear only this newly-created restore schema before replaying the snapshot.
  // CREATE TABLE statements above fail on a non-empty target, rolling back the entire restore.
  const restoreSetup =
    `TRUNCATE ${tables.map(quoteIdentifier).join(",")} CASCADE;\n` +
    tables
      .map(
        (table) =>
          `ALTER TABLE ${quoteIdentifier(table)} DISABLE TRIGGER USER;`,
      )
      .join("\n");
  const restoreFinish = tables
    .map(
      (table) => `ALTER TABLE ${quoteIdentifier(table)} ENABLE TRIGGER USER;`,
    )
    .join("\n");
  const inserts = tables
    .flatMap((table, index) =>
      results[index].map(
        (row) =>
          `INSERT INTO ${quoteIdentifier(table)} (${Object.keys(row).map(quoteIdentifier).join(",")}) VALUES (${Object.values(row).map(literal).join(",")});`,
      ),
    )
    .join("\n");
  fs.writeFileSync(
    `${base}.sql`,
    `-- Restore ONLY into an empty disposable database, never over a live schema.\nBEGIN;\n${schema}\n${restoreSetup}\n${inserts}\n${restoreFinish}\nCOMMIT;\n`,
  );
  console.log(
    `Saved private local backup: ${path.relative(process.cwd(), base)}.json and .sql`,
  );
}
run().catch(() => {
  console.error(
    "Database backup failed. No database writes were made; do not apply the upgrade.",
  );
  process.exitCode = 1;
});
