/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, readJsonObject, uuidInput } from "@/lib/server/http";
// ========================================
// GET BOOKING
// ========================================

export async function GET(request: Request, { id }: { id: string }) {
  try {
    uuidInput(id);
    if (!id) {
      return Response.json(
        {
          error: "Booking id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { requireUserId } = await import("@/lib/server/auth");

    // العميل الحقيقي من Clerk
    const customerId = await requireUserId(request);

    const { getCustomerBookingById } =
      await import("@/lib/server/booking-actions");

    const booking = await getCustomerBookingById(id, customerId);

    if (!booking) {
      return Response.json(
        {
          error: "Booking not found",
        },
        {
          status: 404,
        },
      );
    }

    return Response.json({
      booking,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// UPDATE / CANCEL BOOKING
// ========================================

export async function PATCH(request: Request, { id }: { id: string }) {
  try {
    uuidInput(id);
    if (!id) {
      return Response.json(
        {
          error: "Booking id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { requireUserId } = await import("@/lib/server/auth");

    // لا نقبل customerId من body
    const customerId = await requireUserId(request);

    const body = await readJsonObject(request);

    const { action } = body;

    if (action !== "cancel") {
      return Response.json(
        {
          error: "Invalid booking action",
        },
        {
          status: 400,
        },
      );
    }

    const { cancelCustomerBooking } =
      await import("@/lib/server/booking-actions");

    const booking = await cancelCustomerBooking(id, customerId);

    return Response.json({
      booking,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
