import { apiErrorResponse, ApiError, uuidInput } from "@/lib/server/http";
/** Authenticated visibility now; actual collection stays closed until a merchant integration exists. */
export async function GET(request: Request, { id }: { id: string }) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    uuidInput(id);
    const { getCustomerBookingById } =
      await import("@/lib/server/booking-actions");
    const booking = await getCustomerBookingById(id, user);
    if (!booking) throw new ApiError(404, "Booking not found");
    return Response.json(
      { enabled: false, currency: "ILS", reason: "merchant_setup_required" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
export async function POST(request: Request, { id }: { id: string }) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    uuidInput(id);
    const { getCustomerBookingById } =
      await import("@/lib/server/booking-actions");
    if (!(await getCustomerBookingById(id, user)))
      throw new ApiError(404, "Booking not found");
    const { configuredGateway } = await import("@/lib/server/payment-gateway");
    configuredGateway();
    throw new ApiError(503, "Electronic payment is not activated");
  } catch (e) {
    return apiErrorResponse(e);
  }
}
