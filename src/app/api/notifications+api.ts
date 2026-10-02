import { apiErrorResponse } from "@/lib/server/http";

/** Read the authenticated inbox; provider and customer identities share the same ownership rule. */
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const userId = await requireUserId(request);
    const { listNotifications } =
      await import("@/lib/server/customer-operations");
    return Response.json(
      { notifications: await listNotifications(userId) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Explicit user action marks their own inbox read; no global read-state mutation exists. */
export async function PATCH(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const userId = await requireUserId(request);
    const { markNotificationsRead } =
      await import("@/lib/server/customer-operations");
    await markNotificationsRead(userId);
    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
