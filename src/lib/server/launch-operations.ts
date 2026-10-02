import { isValidBookingDate, buildTimeSlots } from "@/domain/booking-rules";
import {
  parseWeeklySchedule,
  parseServiceSelections,
} from "@/domain/provider-input";
import { databaseSql } from "./db/client";
import { ApiError, textInput, uuidInput } from "./http";
import { parseGeoPoint } from "@/domain/location";

/** Database-backed quotas survive process restarts and cannot be bypassed across workers. */
export async function consumeQuota(
  userId: string,
  bucket: string,
  limit: number,
) {
  const rows =
    await databaseSql`INSERT INTO api_usage(user_id,bucket,window_start,count) VALUES(${userId},${bucket},date_trunc('hour',now()),1)
    ON CONFLICT(user_id,bucket,window_start) DO UPDATE SET count=api_usage.count+1 WHERE api_usage.count<${limit} RETURNING count`;
  if (!rows.length)
    throw new ApiError(429, "Hourly limit reached. Please try later");
}
/** Only the customer and the active, approved assigned provider can read precise coordinates. */
export async function getBookingLocation(userId: string, id: string) {
  uuidInput(id);
  const access =
    await databaseSql`SELECT b.id FROM bookings b LEFT JOIN service_providers p ON p.id=b.provider_id
    WHERE b.id=${id}::uuid AND (b.customer_id=${userId} OR (p.clerk_user_id=${userId} AND p.approval_status='approved' AND p.is_active=true))`;
  if (!access.length) throw new ApiError(404, "Booking not found");
  const rows =
    await databaseSql`SELECT collection,return_location FROM booking_locations WHERE booking_id=${id}::uuid`;
  return rows[0] ?? null;
}
export async function getSavedAddresses(userId: string) {
  return databaseSql`SELECT id,label,address,point FROM saved_addresses WHERE user_id=${userId} ORDER BY created_at DESC LIMIT 20`;
}
export async function saveAddress(
  userId: string,
  body: Record<string, unknown>,
) {
  const label = textInput(body.label, "Label", 40),
    address = textInput(body.address, "Address", 500);
  if (address.length < 5) throw new ApiError(400, "Address is too short");
  let point;
  try {
    point = parseGeoPoint(body.point);
  } catch {
    throw new ApiError(400, "Invalid location");
  }
  // Serialize bounded address creation against deletion and parallel submissions.
  const rows = await databaseSql.transaction([
    databaseSql`SELECT pg_advisory_xact_lock(hashtextextended(${userId},0))`,
    databaseSql`INSERT INTO saved_addresses(user_id,label,address,point) SELECT ${userId},${label},${address},${point ? JSON.stringify(point) : null}::jsonb WHERE (SELECT count(*) FROM saved_addresses WHERE user_id=${userId})<20 RETURNING id,label,address,point`,
  ]);
  if (!rows[1].length) throw new ApiError(409, "Address limit reached");
  return rows[1][0];
}
export async function removeAddress(userId: string, id: string) {
  uuidInput(id);
  await databaseSql`DELETE FROM saved_addresses WHERE id=${id}::uuid AND user_id=${userId}`;
}
export async function providerWorkSettings(
  userId: string,
  body?: Record<string, unknown>,
) {
  const providers =
    await databaseSql`SELECT id FROM service_providers WHERE clerk_user_id=${userId} AND approval_status='approved' AND is_active=true`;
  if (!providers.length) throw new ApiError(403, "Approved provider required");
  const id = providers[0].id;
  if (body) {
    if (typeof body.acceptingRequests !== "boolean")
      throw new ApiError(400, "Choose availability");
    let center;
    try {
      center = parseGeoPoint(body.coverageCenter);
    } catch {
      throw new ApiError(400, "Invalid coverage center");
    }
    const radius = body.coverageRadiusKm;
    if (
      center &&
      (typeof radius !== "number" ||
        !Number.isInteger(radius) ||
        radius < 1 ||
        radius > 100)
    )
      throw new ApiError(400, "Coverage radius must be 1–100 km");
    const dates = body.daysOff;
    if (
      !Array.isArray(dates) ||
      dates.length > 60 ||
      dates.some(
        (day) =>
          typeof day !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          !isValidBookingDate(day),
      )
    )
      throw new ApiError(400, "Invalid days off");
    let selections: ReturnType<typeof parseServiceSelections> | null = null;
    let schedule: ReturnType<typeof parseWeeklySchedule> | null = null;
    try {
      if (body.services != null)
        selections = parseServiceSelections(body.services);
      if (body.availability != null)
        schedule = parseWeeklySchedule(body.availability);
    } catch {
      throw new ApiError(400, "Invalid services or working hours");
    }
    if (
      schedule?.some(
        (day) =>
          day.isAvailable &&
          !buildTimeSlots(day.startTime!, day.endTime!).length,
      )
    )
      throw new ApiError(400, "Each work day needs a full valid hour");
    if (
      selections &&
      new Set(selections.map((s) => s.serviceId)).size !== selections.length
    )
      throw new ApiError(400, "Duplicate service");
    await databaseSql.transaction([
      databaseSql`SELECT id FROM service_providers WHERE id=${id}::uuid FOR UPDATE`,
      databaseSql`INSERT INTO provider_work_settings(provider_id,accepting_requests,coverage_center,coverage_radius_km) VALUES(${id}::uuid,${body.acceptingRequests},${center ? JSON.stringify(center) : null}::jsonb,${center ? (radius as number) : null}) ON CONFLICT(provider_id) DO UPDATE SET accepting_requests=excluded.accepting_requests,coverage_center=excluded.coverage_center,coverage_radius_km=excluded.coverage_radius_km,updated_at=now()`,
      databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT id FROM service_providers WHERE id=${id}::uuid AND clerk_user_id=${userId} AND is_active=true AND approval_status='approved') THEN 1 ELSE 0 END`,
      ...(selections
        ? [
            databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM jsonb_to_recordset(${JSON.stringify(selections)}::jsonb) AS i("serviceId" uuid,"priceAgorot" integer) WHERE NOT EXISTS(SELECT 1 FROM provider_services WHERE provider_id=${id}::uuid AND service_id=i."serviceId")) THEN 0 ELSE 1 END`,
            databaseSql`UPDATE provider_services s SET price_agorot=i."priceAgorot" FROM jsonb_to_recordset(${JSON.stringify(selections)}::jsonb) AS i("serviceId" uuid,"priceAgorot" integer) WHERE s.provider_id=${id}::uuid AND s.service_id=i."serviceId"`,
          ]
        : []),
      ...(schedule
        ? [
            databaseSql`DELETE FROM provider_availability WHERE provider_id=${id}::uuid`,
            databaseSql`INSERT INTO provider_availability(provider_id,day_of_week,is_available,start_time,end_time) SELECT ${id}::uuid,i."dayOfWeek",i."isAvailable",i."startTime"::time,i."endTime"::time FROM jsonb_to_recordset(${JSON.stringify(schedule)}::jsonb) AS i("dayOfWeek" integer,"isAvailable" boolean,"startTime" text,"endTime" text)`,
          ]
        : []),
      databaseSql`DELETE FROM provider_days_off WHERE provider_id=${id}::uuid`,
      databaseSql`INSERT INTO provider_days_off(provider_id,day) SELECT ${id}::uuid,value::date FROM jsonb_array_elements_text(${JSON.stringify([...new Set(dates)])}::jsonb) AS t(value)`,
    ]);
  }
  const settings =
    await databaseSql`SELECT accepting_requests,coverage_center,coverage_radius_km FROM provider_work_settings WHERE provider_id=${id}::uuid`;
  const days =
    await databaseSql`SELECT day::text FROM provider_days_off WHERE provider_id=${id}::uuid ORDER BY day`;
  const services =
    await databaseSql`SELECT p.service_id AS "serviceId",p.price_agorot AS "priceAgorot",s.slug,s.name FROM provider_services p JOIN services s ON s.id=p.service_id WHERE p.provider_id=${id}::uuid ORDER BY s.name`;
  const availability =
    await databaseSql`SELECT day_of_week AS "dayOfWeek",is_available AS "isAvailable",start_time::text AS "startTime",end_time::text AS "endTime" FROM provider_availability WHERE provider_id=${id}::uuid ORDER BY day_of_week`;
  return {
    services,
    availability,
    acceptingRequests: settings[0]?.accepting_requests ?? true,
    coverageCenter: settings[0]?.coverage_center ?? null,
    coverageRadiusKm: settings[0]?.coverage_radius_km ?? null,
    daysOff: days.map((d) => d.day),
  };
}
