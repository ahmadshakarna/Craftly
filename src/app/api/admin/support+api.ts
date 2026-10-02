import { apiErrorResponse, readJsonObject } from "@/lib/server/http";

/** Server-side private-metadata admin authorization precedes all support data access. */
export async function GET(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");
    await requireAdminUserId(request);
    const { listSupportRequests } =
      await import("@/lib/server/customer-operations");
    return Response.json(
      { requests: await listSupportRequests(null) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Administrators resolve a specific request; the resolution is visible to its author. */
export async function PATCH(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");
    await requireAdminUserId(request);
    const body = await readJsonObject(request);
    const { resolveSupportRequest } =
      await import("@/lib/server/customer-operations");
    return Response.json(
      { request: await resolveSupportRequest(body.id, body.resolution) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
