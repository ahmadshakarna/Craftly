import { apiErrorResponse, readJsonObject } from "@/lib/server/http";

/** A customer's support history never includes another customer's conversation. */
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const userId = await requireUserId(request);
    const { listSupportRequests } =
      await import("@/lib/server/customer-operations");
    return Response.json(
      { requests: await listSupportRequests(userId) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Store a validated request for the app's administrators; no external email is sent. */
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const userId = await requireUserId(request);
    const body = await readJsonObject(request);
    const { createSupportRequest } =
      await import("@/lib/server/customer-operations");
    return Response.json(
      { request: await createSupportRequest(userId, body) },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
