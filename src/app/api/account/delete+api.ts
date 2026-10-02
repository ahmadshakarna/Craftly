import { ApiError, apiErrorResponse, readJsonObject } from "@/lib/server/http";
/** No customer identifier is accepted in the body. Only the authenticated account can be deleted. */
export async function POST(request: Request) {
  try {
    // Require the explicit session token used by our app; cross-site cookie-only forms cannot delete accounts.
    if (!request.headers.get("authorization")?.startsWith("Bearer "))
      throw new ApiError(401, "Unauthorized");
    const { requireUserId } = await import("@/lib/server/auth");
    const id = await requireUserId(request, { allowDeleting: true });
    const { deleteAccount } = await import("@/lib/server/account-deletion");
    return Response.json(
      await deleteAccount(id, await readJsonObject(request)),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
