/** Server-only deletion persistence: atomic personal-data removal with a durable, non-reversible identity fingerprint. */
import { createHash, randomUUID } from "node:crypto";
import { databaseSql } from "./db/client";
import { ApiError } from "./http";
export const deletionKey = (userId: string) =>
  createHash("sha256").update(userId).digest("hex");
export async function deletionState(userId: string) {
  try {
    const rows =
      await databaseSql`SELECT status FROM account_deletions WHERE user_key=${deletionKey(userId)}`;
    return rows[0]?.status as "prepared" | "complete" | undefined;
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return undefined;
    throw error;
  }
}
export async function assertAccountUsable(userId: string) {
  if (await deletionState(userId))
    throw new ApiError(403, "Account deletion in progress");
}
/** No deletion starts while either role has a vehicle or service in progress. */
export async function checkDeletionAllowed(userId: string) {
  const ready =
    await databaseSql`SELECT to_regclass('public.account_deletions') AS ready`;
  if (!ready[0]?.ready)
    throw new ApiError(503, "Account deletion is not configured yet");
  const rows =
    await databaseSql`SELECT 1 FROM bookings b LEFT JOIN service_providers p ON p.id=b.provider_id
    WHERE (b.customer_id=${userId} OR p.clerk_user_id=${userId}) AND b.status IN ('on_the_way','in_progress') LIMIT 1`;
  if (rows.length)
    throw new ApiError(
      409,
      "Finish active services before deleting the account",
    );
}
export async function prepareAccountDeletion(userId: string) {
  const key = deletionKey(userId);
  const anonymousId = `deleted_${randomUUID()}`;
  try {
    await databaseSql.transaction([
      databaseSql`SELECT pg_advisory_xact_lock(hashtextextended(${userId},0))`,
      databaseSql`SELECT id FROM service_providers WHERE clerk_user_id=${userId} FOR UPDATE`,
      databaseSql`SELECT b.id FROM bookings b LEFT JOIN service_providers p ON p.id=b.provider_id WHERE b.customer_id=${userId} OR p.clerk_user_id=${userId} FOR UPDATE OF b`,
      databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM bookings b LEFT JOIN service_providers p ON p.id=b.provider_id WHERE (b.customer_id=${userId} OR p.clerk_user_id=${userId}) AND b.status IN ('on_the_way','in_progress')) THEN 0 ELSE 1 END`,
      databaseSql`INSERT INTO account_deletions(user_key,anonymous_id) VALUES(${key},${anonymousId}) ON CONFLICT(user_key) DO NOTHING`,
      databaseSql`UPDATE bookings b SET status='cancelled',updated_at=now() WHERE b.status IN ('pending','confirmed') AND (b.customer_id=${userId} OR b.provider_id IN (SELECT id FROM service_providers WHERE clerk_user_id=${userId}))`,
      databaseSql`UPDATE vehicle_jobs v SET make_model='[removed]',plate='[removed]',problem='[removed]',return_address='[removed]',quote_note=NULL,updated_at=now() FROM bookings b WHERE b.id=v.booking_id AND b.customer_id=${userId}`,
      databaseSql`DELETE FROM booking_locations WHERE booking_id IN (SELECT id FROM bookings WHERE customer_id=${userId})`,
      databaseSql`DELETE FROM favorite_services WHERE user_id=${userId}`,
      databaseSql`DELETE FROM saved_addresses WHERE user_id=${userId}`,
      databaseSql`DELETE FROM push_devices WHERE user_id=${userId}`,
      databaseSql`DELETE FROM api_usage WHERE user_id=${userId}`,
      databaseSql`DELETE FROM push_outbox WHERE user_id=${userId}`,
      databaseSql`DELETE FROM provider_days_off WHERE provider_id IN (SELECT id FROM service_providers WHERE clerk_user_id=${userId})`,
      databaseSql`DELETE FROM provider_work_settings WHERE provider_id IN (SELECT id FROM service_providers WHERE clerk_user_id=${userId})`,
      databaseSql`DELETE FROM reviews WHERE customer_id=${userId}`,
      databaseSql`DELETE FROM support_requests WHERE customer_id=${userId}`,
      databaseSql`DELETE FROM notifications WHERE user_id=${userId}`,
      databaseSql`UPDATE bookings SET customer_id=(SELECT anonymous_id FROM account_deletions WHERE user_key=${key}),address='[removed]',contact_phone=NULL,notes=NULL,updated_at=now() WHERE customer_id=${userId}`,
      databaseSql`UPDATE provider_services SET is_available=false WHERE provider_id IN (SELECT id FROM service_providers WHERE clerk_user_id=${userId})`,
      databaseSql`UPDATE service_providers SET clerk_user_id=NULL,full_name='[removed]',phone=NULL,email=NULL,profile_image=NULL,bio=NULL,city=NULL,rejection_reason=NULL,is_active=false,is_verified=false,updated_at=now() WHERE clerk_user_id=${userId}`,
    ]);
  } catch (error) {
    const code =
      (error as { code?: string; cause?: { code?: string } }).code ??
      (error as { cause?: { code?: string } }).cause?.code;
    if (code === "22012")
      throw new ApiError(
        409,
        "Finish active services before deleting the account",
      );
    if (code === "42P01")
      throw new ApiError(503, "Account deletion is not configured yet");
    throw error;
  }
}
export async function finishAccountDeletion(userId: string) {
  await databaseSql`UPDATE account_deletions SET status='complete',completed_at=now() WHERE user_key=${deletionKey(userId)}`;
}
