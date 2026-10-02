/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");

    await requireAdminUserId(request);

    return Response.json({
      isAdmin: true,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
