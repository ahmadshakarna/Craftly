/** Server-only: ownership, version checks and quote consent are enforced on every write. */
import { databaseSql } from "./db/client";
import { ApiError, textInput, uuidInput } from "./http";
import type {
  VehicleDetails,
  VehicleJob,
  VehiclePhase,
} from "@/domain/vehicle-job";

export function parseVehicleDetails(value: unknown): VehicleDetails {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ApiError(400, "Vehicle details are required");
  const data = value as Record<string, unknown>;
  const makeModel = textInput(data.makeModel, "Vehicle model", 100);
  const plate = textInput(data.plate, "Plate", 30);
  const problem = textInput(data.problem, "Problem", 2000);
  const returnAddress = textInput(data.returnAddress, "Return address", 500);
  if (
    makeModel.length < 2 ||
    plate.length < 2 ||
    problem.length < 10 ||
    returnAddress.length < 5
  )
    throw new ApiError(400, "Complete the vehicle details");
  return { makeModel, plate, problem, returnAddress };
}

/** Public response deliberately omits Clerk identifiers and provider administrative fields. */
export async function getVehicleJob(
  userId: string,
  bookingId: string,
): Promise<VehicleJob & { providerActor: boolean; bookingStatus: string }> {
  uuidInput(bookingId, "Booking ID");
  const rows =
    await databaseSql`SELECT v.booking_id AS "bookingId",v.make_model AS "makeModel",v.plate,v.problem,
    v.return_address AS "returnAddress",v.status,v.version,v.quote_agorot AS "quoteAgorot",v.quote_note AS "quoteNote",v.approved_at AS "approvedAt",v.declined_at AS "declinedAt",
    b.status AS "bookingStatus",(p.clerk_user_id=${userId} AND b.customer_id<>${userId}) AS "providerActor"
    FROM vehicle_jobs v JOIN bookings b ON b.id=v.booking_id JOIN service_providers p ON p.id=b.provider_id
    WHERE b.id=${bookingId}::uuid AND (b.customer_id=${userId} OR (p.clerk_user_id=${userId} AND p.approval_status='approved' AND p.is_active))`;
  if (!rows[0]) throw new ApiError(404, "Vehicle booking not found");
  return rows[0] as VehicleJob & {
    providerActor: boolean;
    bookingStatus: string;
  };
}

/** Compare-and-set serializes competing quotes and prevents approval of an outdated amount. */
export async function updateVehicleJob(
  userId: string,
  bookingId: string,
  input: Record<string, unknown>,
) {
  const current = await getVehicleJob(userId, bookingId);
  if (!Number.isInteger(input.version) || input.version !== current.version)
    throw new ApiError(409, "Vehicle booking changed. Refresh first");
  const next = input.action;
  let status: VehiclePhase;
  let quote = current.quoteAgorot;
  let note = current.quoteNote;
  let approve = false;
  let decline = false;
  if (!current.providerActor) {
    if (
      !["approve_quote", "decline_quote"].includes(String(next)) ||
      current.status !== "quote_pending" ||
      current.quoteAgorot === null
    )
      throw new ApiError(409, "No quote available to approve");
    approve = next === "approve_quote";
    decline = next === "decline_quote";
    status = approve ? "repairing" : "quote_declined";
  } else {
    const transitions: Partial<Record<VehiclePhase, VehiclePhase>> = {
      awaiting_pickup: "picked_up",
      picked_up: "diagnosing",
      repairing: "returning",
      quote_declined: "returning",
      returning: "delivered",
    };
    if (
      next === "quote" &&
      ["diagnosing", "quote_pending"].includes(current.status)
    ) {
      if (
        !Number.isSafeInteger(input.quoteAgorot) ||
        (input.quoteAgorot as number) < 0 ||
        (input.quoteAgorot as number) > 100000000
      )
        throw new ApiError(400, "Invalid repair amount");
      quote = input.quoteAgorot as number;
      note = textInput(
        input.quoteNote,
        "Repair work and estimated duration",
        2000,
      );
      if (note.length < 10)
        throw new ApiError(400, "Describe the repair and estimated duration");
      status = "quote_pending";
    } else {
      if (next !== transitions[current.status])
        throw new ApiError(409, "Invalid vehicle transition");
      status = next as VehiclePhase;
    }
  }
  if (current.bookingStatus !== "in_progress")
    throw new ApiError(409, "Start the booking before changing vehicle phases");
  // The booking row is locked before the vehicle row to match cancellation/status writes.
  const results = await databaseSql.transaction([
    databaseSql`SELECT id FROM bookings WHERE id=${bookingId}::uuid FOR UPDATE`,
    databaseSql`UPDATE vehicle_jobs v SET status=${status},version=v.version+1,quote_agorot=${quote},quote_note=${note},
      approved_at=CASE WHEN ${approve} THEN now() ELSE v.approved_at END,
      declined_at=CASE WHEN ${decline} THEN now() ELSE v.declined_at END,updated_at=now()
      FROM bookings b JOIN service_providers p ON p.id=b.provider_id
      WHERE v.booking_id=b.id AND b.id=${bookingId}::uuid AND b.status='in_progress' AND v.version=${current.version}
        AND v.status=${current.status} AND ((b.customer_id=${userId} AND ${approve || decline}) OR (p.clerk_user_id=${userId} AND b.customer_id<>${userId} AND NOT ${approve || decline} AND p.approval_status='approved' AND p.is_active))
      RETURNING v.booking_id`,
  ]);
  if (!results[1]?.length)
    throw new ApiError(409, "Vehicle booking changed. Refresh first");
  return getVehicleJob(userId, bookingId);
}
