import { apiErrorResponse } from "@/lib/server/http";
export async function GET(request: Request, { id }: { id: string }) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const userId = await requireUserId(request);
    const { getBookingLocation } =
      await import("@/lib/server/launch-operations");
    return Response.json(
      { location: await getBookingLocation(userId, id) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
