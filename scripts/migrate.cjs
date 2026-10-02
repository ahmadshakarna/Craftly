/** Apply tracked migrations atomically, without silently adopting an existing live schema. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { neon } = require("@neondatabase/serverless");

async function run() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const sql = neon(process.env.DATABASE_URL);
  const existing =
    await sql`SELECT to_regclass('public.homeservice_migrations') AS ledger, to_regclass('public.categories') AS catalog`;
  if (existing[0].catalog && !existing[0].ledger)
    throw new Error(
      "Existing database needs a reviewed migration baseline. Rehearse on a staging branch; do not run the fresh-install migrator here.",
    );
  await sql`CREATE TABLE IF NOT EXISTS homeservice_migrations (tag text PRIMARY KEY, hash text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`;
  const applied = await sql`SELECT tag, hash FROM homeservice_migrations`;
  const journal = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../drizzle/meta/_journal.json"),
      "utf8",
    ),
  );
  for (const entry of journal.entries) {
    const content = fs.readFileSync(
      path.join(__dirname, "../drizzle", `${entry.tag}.sql`),
      "utf8",
    );
    const hash = crypto.createHash("sha256").update(content).digest("hex");
    const previous = applied.find((migration) => migration.tag === entry.tag);
    if (previous) {
      if (previous.hash !== hash)
        throw new Error(`Migration changed after application: ${entry.tag}`);
      continue;
    }
    // One migration is a single transaction: DDL and its ledger entry commit together.
    await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(482706150)`,
      ...content
        .split("--> statement-breakpoint")
        .map((statement) => statement.trim())
        .filter(Boolean)
        .map((statement) => sql.query(statement)),
      sql`INSERT INTO homeservice_migrations(tag, hash) VALUES(${entry.tag}, ${hash})`,
    ]);
    console.log(`Applied ${entry.tag}`);
  }
}
run().catch((error) => {
  // Credentials/connection strings from driver failures must never enter build logs.
  const safe =
    error instanceof Error &&
    /^(DATABASE_URL|Existing database|Migration changed)/.test(error.message);
  console.error(
    safe
      ? error.message
      : "Migration failed. No changes from the failing migration were committed; inspect the database securely.",
  );
  process.exitCode = 1;
});
