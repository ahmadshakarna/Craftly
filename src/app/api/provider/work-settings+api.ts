import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { providerWorkSettings } =
      await import("@/lib/server/launch-operations");
    return Response.json(
      { settings: await providerWorkSettings(user) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
export async function PUT(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { consumeQuota } = await import("@/lib/server/launch-operations");
    await consumeQuota(user, "work-settings", 30);
    const { providerWorkSettings } =
      await import("@/lib/server/launch-operations");
    return Response.json({
      settings: await providerWorkSettings(user, await readJsonObject(request)),
    });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
