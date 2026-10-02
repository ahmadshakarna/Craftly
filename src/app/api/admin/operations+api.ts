import { apiErrorResponse } from "@/lib/server/http";
/** Aggregate operational signals only; secrets and customer rows never appear in readiness output. */
export async function GET(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");
    await requireAdminUserId(request);
    const { databaseSql } = await import("@/lib/server/db/client");
    const rows =
      await databaseSql`SELECT (SELECT count(*)::int FROM bookings WHERE status='pending' AND created_at<now()-interval '24 hours') AS waiting,(SELECT count(*)::int FROM bookings WHERE status IN ('confirmed','on_the_way','in_progress') AND booking_date<(now() AT TIME ZONE 'Asia/Hebron')::date::text) AS overdue,(SELECT count(*)::int FROM support_requests WHERE status='open') AS support,(SELECT count(*)::int FROM push_outbox WHERE state='failed') AS push_failed,(SELECT count(*)::int FROM service_providers WHERE approval_status='pending') AS applications`;
    const { assistantConfiguration } =
      await import("@/lib/server/assistant-actions");
    return Response.json(
      {
        operations: rows[0],
        integrations: {
          payments: false,
          assistant: assistantConfiguration().enabled,
          pushWorker: process.env.PUSH_ENABLED === "true",
          appleRevocation:
            !!process.env.APPLE_TEAM_ID &&
            !!process.env.APPLE_KEY_ID &&
            !!process.env.APPLE_PRIVATE_KEY,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
