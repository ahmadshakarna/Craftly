import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
/** Only the authenticated account can read or accept its own policy version. */
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const id = await requireUserId(request);
    const { getAccountStatus } = await import("@/lib/server/account-actions");
    return Response.json(await getAccountStatus(id), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const id = await requireUserId(request);
    const { completeOnboarding } = await import("@/lib/server/account-actions");
    return Response.json(
      await completeOnboarding(id, await readJsonObject(request)),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
