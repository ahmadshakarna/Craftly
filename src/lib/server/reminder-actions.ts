import { databaseSql } from "./db/client";
/** One reminder per account and appointment snapshot. A reschedule gets a new reminder; cancellation is excluded. */
export async function queueAppointmentReminders(now = new Date()) {
  const result = await databaseSql.transaction([
    databaseSql`SELECT pg_advisory_xact_lock(482706153)`,
    databaseSql`INSERT INTO notifications(user_id,booking_id,status)
      SELECT audience.user_id,b.id,'reminder_'||b.booking_date||'_'||b.start_time::text
      FROM bookings b LEFT JOIN service_providers p ON p.id=b.provider_id
      CROSS JOIN LATERAL (SELECT b.customer_id AS user_id UNION SELECT p.clerk_user_id) audience
      WHERE b.status='confirmed' AND audience.user_id IS NOT NULL AND audience.user_id NOT LIKE 'deleted_%'
        AND ((b.booking_date::date+b.start_time) AT TIME ZONE 'Asia/Hebron')>${now.toISOString()}::timestamptz
        AND ((b.booking_date::date+b.start_time) AT TIME ZONE 'Asia/Hebron')<=${now.toISOString()}::timestamptz+interval '1 hour'
        AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.booking_id=b.id AND n.user_id=audience.user_id AND n.status='reminder_'||b.booking_date||'_'||b.start_time::text)
      ORDER BY b.booking_date,b.start_time LIMIT 100 RETURNING id`,
    // Usage buckets enforce an hourly budget; expired counters need not retain identity indefinitely.
    databaseSql`DELETE FROM api_usage WHERE window_start<now()-interval '48 hours'`,
  ]);
  return { queued: result[1].length };
}
