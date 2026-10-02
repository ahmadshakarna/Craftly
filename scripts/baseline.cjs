/** Compare an existing schema to migrations 0000–0004 before adopting their ledger. Default: read only. */
const fs = require("node:fs");
const crypto = require("node:crypto");
const { neon } = require("@neondatabase/serverless");
const { PGlite } = require("@electric-sql/pglite");
const metadata = {
  columns:
    "SELECT table_name,column_name,udt_name,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,column_name",
  constraints:
    "SELECT c.relname AS table_name,con.conname,con.contype,pg_get_constraintdef(con.oid) AS definition FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND con.contype <> 'n' ORDER BY c.relname,con.conname",
  indexes:
    "SELECT tablename AS table_name,indexname,indexdef AS definition FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname",
};
const normalize = (rows) =>
  rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([key, value]) => [
        key,
        typeof value === "string"
          ? value
              .replaceAll('"', "")
              .replaceAll("public.", "")
              .replace(/\s+/g, " ")
              .trim()
          : value,
      ]),
    ),
  );
async function run() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const sql = neon(process.env.DATABASE_URL);
  const reference = new PGlite();
  try {
    const entries = JSON.parse(
      fs.readFileSync("drizzle/meta/_journal.json", "utf8"),
    ).entries.filter((entry) => entry.idx <= 4);
    for (const entry of entries)
      await reference.exec(fs.readFileSync(`drizzle/${entry.tag}.sql`, "utf8"));
    const reports = [];
    for (const [kind, query] of Object.entries(metadata)) {
      const expected = normalize((await reference.query(query)).rows);
      const [actualRows] = await sql.transaction([sql.query(query)], {
        readOnly: true,
      });
      const actual = normalize(actualRows);
      const missing = expected.filter(
        (row) =>
          !actual.some(
            (other) => JSON.stringify(other) === JSON.stringify(row),
          ),
      );
      const extra = actual.filter(
        (row) =>
          !expected.some(
            (other) => JSON.stringify(other) === JSON.stringify(row),
          ),
      );
      reports.push({
        kind,
        matches: missing.length === 0 && extra.length === 0,
        missingOrChanged: missing.map(
          (row) =>
            `${row.table_name}.${row.column_name || row.conname || row.indexname}`,
        ),
        extraOrChanged: extra.map(
          (row) =>
            `${row.table_name}.${row.column_name || row.conname || row.indexname}`,
        ),
      });
    }
    console.log(
      JSON.stringify(
        {
          baseline: "0004_curly_skin",
          mode: process.argv.includes("--apply") ? "apply" : "read-only",
          reports,
        },
        null,
        2,
      ),
    );
    if (!reports.every((report) => report.matches)) {
      console.log(
        "Schema differs from the tracked baseline. Preserve this report and review the differences; no database writes were made.",
      );
      process.exitCode = 1;
      return;
    }
    if (!process.argv.includes("--apply")) {
      console.log(
        "Schema matches. Rehearse the remaining migrations on a staging branch before adopting the baseline.",
      );
      return;
    }
    if (!process.argv.includes("--backup-verified"))
      throw new Error(
        "A verified backup is required before applying the baseline",
      );
    const values = entries.map((entry) => ({
      tag: entry.tag,
      hash: crypto
        .createHash("sha256")
        .update(fs.readFileSync(`drizzle/${entry.tag}.sql`))
        .digest("hex"),
    }));
    // Only the migration ledger is written here. Historical migrations are never replayed on live data.
    await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(482706150)`,
      sql`CREATE TABLE homeservice_migrations(tag text PRIMARY KEY,hash text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())`,
      sql`INSERT INTO homeservice_migrations(tag,hash) SELECT item.tag,item.hash FROM jsonb_to_recordset(${JSON.stringify(values)}::jsonb) AS item(tag text,hash text)`,
    ]);
    console.log(
      "Adopted verified baseline. Run the tracked migrator to apply 0005 and later.",
    );
  } finally {
    await reference.close();
  }
}
run().catch((error) => {
  console.error(
    error.message ===
      "A verified backup is required before applying the baseline"
      ? error.message
      : "Baseline check failed. Inspect securely; the baseline transaction is atomic.",
  );
  process.exitCode = 1;
});
