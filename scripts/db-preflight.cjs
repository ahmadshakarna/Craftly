/** Inspect schema metadata and aggregate integrity counts only; never emit customer rows or credentials. */
const { neon } = require("@neondatabase/serverless");
async function run() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const sql = neon(process.env.DATABASE_URL);
  const [tables, columns, constraints, migrations] = await sql.transaction(
    [
      sql`SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name`,
      sql`SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('bookings','categories','services','vehicle_jobs') ORDER BY table_name,column_name`,
      sql`SELECT conname FROM pg_constraint WHERE conname IN ('bookings_provider_interval_exclusion','bookings_status_check','bookings_price_check','provider_services_price_check') ORDER BY conname`,
      sql`SELECT to_regclass('public.homeservice_migrations') AS ledger,to_regclass('public.vehicle_jobs') AS vehicles,to_regclass('public.notifications') AS inbox,to_regclass('public.support_requests') AS support`,
    ],
    { readOnly: true },
  );
  console.log(
    JSON.stringify(
      {
        tables: tables.map((t) => t.table_name),
        columns,
        constraints: constraints.map((c) => c.conname),
        migrationReadiness: migrations[0],
      },
      null,
      2,
    ),
  );
  if (tables.some((t) => t.table_name === "bookings")) {
    const [counts] = await sql.transaction(
      [
        sql`SELECT count(*)::int AS bookings,count(*) FILTER(WHERE price_agorot<0)::int AS invalid_prices,count(*) FILTER(WHERE status NOT IN ('pending','confirmed','on_the_way','in_progress','completed','cancelled'))::int AS invalid_statuses FROM bookings`,
      ],
      { readOnly: true },
    );
    console.log(JSON.stringify({ aggregateChecks: counts[0] }));
  }
}
run().catch(() => {
  console.error(
    "Read-only database preflight failed. Inspect connectivity securely; no database changes were made.",
  );
  process.exitCode = 1;
});
