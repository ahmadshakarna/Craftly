/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse } from "@/lib/server/http";
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const { submitProviderApplication } =
      await import("@/lib/server/provider-application-actions");

    const application = await submitProviderApplication(userId);

    return Response.json({
      success: true,
      application,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
