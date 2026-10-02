/** Server-only persistence and business operations. Never import into a client component. */
import { databaseSql } from "./db/client";
import { ApiError } from "./http";

/**
 * Neon HTTP transactions are non-interactive. Lock and validate the parent before
 * replacing child rows, so a failed INSERT rolls back DELETE and concurrent edits
 * serialize. The status guard also prevents edits after an application is submitted.
 */
export async function replaceProviderServices(
  providerId: string,
  clerkUserId: string,
  selections: { serviceId: string; priceAgorot: number }[],
) {
  try {
    await databaseSql.transaction([
      databaseSql`SELECT id FROM service_providers WHERE id = ${providerId}::uuid AND clerk_user_id = ${clerkUserId} FOR UPDATE`,
      databaseSql`SELECT 1 / CASE WHEN EXISTS (SELECT 1 FROM service_providers WHERE id = ${providerId}::uuid AND clerk_user_id = ${clerkUserId} AND approval_status IN ('draft', 'rejected')) THEN 1 ELSE 0 END AS editable`,
      databaseSql`DELETE FROM provider_services WHERE provider_id = ${providerId}::uuid`,
      databaseSql`INSERT INTO provider_services (provider_id, service_id, price_agorot, is_available)
        SELECT ${providerId}::uuid, item."serviceId"::uuid, item."priceAgorot", TRUE
        FROM jsonb_to_recordset(${JSON.stringify(selections)}::jsonb) AS item("serviceId" text, "priceAgorot" integer)`,
    ]);
  } catch (error) {
    handleEditConflict(error);
  }
}

/** Replace the complete weekly schedule in the same transaction as the edit guard. */
export async function replaceProviderAvailability(
  providerId: string,
  clerkUserId: string,
  schedule: {
    dayOfWeek: number;
    isAvailable: boolean;
    startTime: string | null;
    endTime: string | null;
  }[],
) {
  try {
    await databaseSql.transaction([
      databaseSql`SELECT id FROM service_providers WHERE id = ${providerId}::uuid AND clerk_user_id = ${clerkUserId} FOR UPDATE`,
      databaseSql`SELECT 1 / CASE WHEN EXISTS (SELECT 1 FROM service_providers WHERE id = ${providerId}::uuid AND clerk_user_id = ${clerkUserId} AND approval_status IN ('draft', 'rejected')) THEN 1 ELSE 0 END AS editable`,
      databaseSql`DELETE FROM provider_availability WHERE provider_id = ${providerId}::uuid`,
      databaseSql`INSERT INTO provider_availability (provider_id, day_of_week, is_available, start_time, end_time)
        SELECT ${providerId}::uuid, item."dayOfWeek", item."isAvailable", item."startTime"::time, item."endTime"::time
        FROM jsonb_to_recordset(${JSON.stringify(schedule)}::jsonb) AS item("dayOfWeek" integer, "isAvailable" boolean, "startTime" text, "endTime" text)`,
    ]);
  } catch (error) {
    handleEditConflict(error);
  }
}

/** Expected transaction races require a refresh; never retry a write silently. */
export async function submitValidatedProvider(
  providerId: string,
  clerkUserId: string,
) {
  try {
    // All child replacement commands acquire this same parent lock first.
    await databaseSql.transaction([
      databaseSql`SELECT id FROM service_providers WHERE id=${providerId}::uuid AND clerk_user_id=${clerkUserId} FOR UPDATE`,
      databaseSql`SELECT 1 / CASE WHEN EXISTS (
        SELECT 1 FROM service_providers p WHERE p.id=${providerId}::uuid AND p.clerk_user_id=${clerkUserId}
        AND p.approval_status IN ('draft','rejected')
        AND length(trim(p.full_name)) > 0 AND length(trim(coalesce(p.phone,''))) > 0 AND length(trim(coalesce(p.city,''))) > 0
        AND EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id=p.id)
        AND NOT EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id=p.id AND s.price_agorot <= 0)
        AND (SELECT count(*) FROM provider_availability a WHERE a.provider_id=p.id)=7
        AND EXISTS (SELECT 1 FROM provider_availability a WHERE a.provider_id=p.id AND a.is_available)
      ) THEN 1 ELSE 0 END AS ready`,
      databaseSql`UPDATE service_providers SET approval_status='pending', rejection_reason=NULL, updated_at=now() WHERE id=${providerId}::uuid AND clerk_user_id=${clerkUserId}`,
    ]);
  } catch (error) {
    handleEditConflict(error);
  }
}

/** Expected transaction races require a refresh; never retry a write silently. */
function handleEditConflict(error: unknown): never {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : null;
  if (code === "22012" || code === "40001" || code === "40P01")
    throw new ApiError(409, "Application changed. Refresh and try again");
  throw error;
}
