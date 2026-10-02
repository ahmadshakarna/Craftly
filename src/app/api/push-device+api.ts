import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { consumeQuota } = await import("@/lib/server/launch-operations");
    await consumeQuota(user, "push-device", 30);
    const { registerPush } = await import("@/lib/server/push-actions");
    await registerPush(user, await readJsonObject(request));
    return Response.json({ success: true });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
