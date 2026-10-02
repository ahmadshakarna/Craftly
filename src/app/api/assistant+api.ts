import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    await requireUserId(request);
    const { assistantConfiguration } =
      await import("@/lib/server/assistant-actions");
    return Response.json(assistantConfiguration(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const body = await readJsonObject(request);
    const { assistantReply } = await import("@/lib/server/assistant-actions");
    return Response.json(await assistantReply(user, body), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
