/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const { getProviderDashboard } =
      await import("@/lib/server/provider-dashboard-actions");

    const dashboard = await getProviderDashboard(userId);

    return Response.json(dashboard);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// UPDATE BOOKING
// ========================================

export async function PATCH(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const body = await readJsonObject(request);

    const bookingId = String(body.bookingId ?? "");

    const action = String(body.action ?? "");

    if (!bookingId) {
      throw new Error("Booking ID is required");
    }

    const allowedActions = [
      "accept",
      "reject",
      "on_the_way",
      "start",
      "complete",
    ] as const;

    if (!allowedActions.includes(action as (typeof allowedActions)[number])) {
      throw new Error("Invalid booking action");
    }

    const { updateProviderBookingStatus } =
      await import("@/lib/server/provider-dashboard-actions");

    const booking = await updateProviderBookingStatus(
      userId,
      bookingId,
      action as "accept" | "reject" | "on_the_way" | "start" | "complete",
    );

    return Response.json({
      success: true,
      booking,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
