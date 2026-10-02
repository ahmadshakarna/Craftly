import { databaseSql } from "./db/client";
import { ApiError, textInput, uuidInput } from "./http";
import {
  buildTimeSlots,
  isValidBookingDate,
  isFutureSlot,
} from "@/domain/booking-rules";
/** A changed appointment needs provider confirmation again. Accepted prices remain snapshotted. */
export async function rescheduleBooking(
  userId: string,
  id: string,
  body: Record<string, unknown>,
) {
  if (
    typeof body.revision !== "number" ||
    !Number.isInteger(body.revision) ||
    body.revision < 0
  )
    throw new ApiError(400, "Refresh booking before changing it");
  uuidInput(id);
  const date = textInput(body.date, "Date", 10),
    time = textInput(body.time, "Time", 5),
    expected = body.revision;
  if (
    !isValidBookingDate(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    !isFutureSlot(date, time)
  )
    throw new ApiError(400, "Choose a valid future appointment");
  const rows =
    await databaseSql`SELECT provider_id,status,updated_at FROM bookings WHERE id=${id}::uuid AND customer_id=${userId}`;
  if (!rows.length) throw new ApiError(404, "Booking not found");
  const booking = rows[0];
  if (!["pending", "confirmed"].includes(booking.status))
    throw new ApiError(409, "Cannot reschedule after travel starts");
  const availability =
    await databaseSql`SELECT start_time::text,end_time::text FROM provider_availability WHERE provider_id=${booking.provider_id}::uuid AND day_of_week=${new Date(`${date}T12:00:00Z`).getUTCDay()} AND is_available=true`;
  if (
    !availability.length ||
    !buildTimeSlots(
      availability[0].start_time.slice(0, 5),
      availability[0].end_time.slice(0, 5),
    ).includes(time)
  )
    throw new ApiError(400, "Time is outside working hours");
  try {
    const result = await databaseSql.transaction([
      databaseSql`SELECT id FROM service_providers WHERE id=${booking.provider_id}::uuid FOR UPDATE`,
      databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM service_providers WHERE id=${booking.provider_id}::uuid AND is_active=true AND approval_status='approved') THEN 1 ELSE 0 END`,
      databaseSql`SELECT id FROM bookings WHERE id=${id}::uuid AND customer_id=${userId} FOR UPDATE`,
      // Paid appointments cannot silently bypass a future refund/reconciliation policy.
      databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM payment_intents WHERE booking_id=${id}::uuid AND state IN ('processing','succeeded','partially_refunded')) THEN 0 ELSE 1 END`,
      // Recheck inside the provider lock: work settings may change after the preview was loaded.
      databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM provider_availability WHERE provider_id=${booking.provider_id}::uuid AND day_of_week=${new Date(`${date}T12:00:00Z`).getUTCDay()} AND is_available=true AND ${time}::time>=start_time AND extract(epoch FROM ${time}::time)+3600<=extract(epoch FROM end_time) AND mod(extract(epoch FROM ${time}::time)-extract(epoch FROM start_time),3600)=0) THEN 1 ELSE 0 END`,
      databaseSql`UPDATE bookings SET booking_date=${date},start_time=${time}::time,status='pending',updated_at=now() WHERE id=${id}::uuid AND customer_id=${userId} AND status IN ('pending','confirmed') AND revision=${expected as number} RETURNING id,status,booking_date,start_time,updated_at`,
    ]);
    if (!result[5].length)
      throw new ApiError(409, "Booking changed. Refresh before rescheduling");
    return result[5][0];
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (["23505", "23P01", "23514"].includes(code ?? ""))
      throw new ApiError(409, "Appointment unavailable. Choose another time");
    if (code === "22012")
      throw new ApiError(
        409,
        "Provider hours or payment state changed. Refresh the booking",
      );
    throw e;
  }
}
