import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function POST(request: Request, { id }: { id: string }) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { consumeQuota } = await import("@/lib/server/launch-operations");
    await consumeQuota(user, "reschedule", 20);
    const { rescheduleBooking } =
      await import("@/lib/server/reschedule-actions");
    return Response.json({
      booking: await rescheduleBooking(user, id, await readJsonObject(request)),
    });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
