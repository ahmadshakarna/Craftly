/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, readJsonObject, uuidInput } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");

    await requireAdminUserId(request);

    // استخراج ID من URL
    const url = new URL(request.url);

    const parts = url.pathname.split("/").filter(Boolean);

    const providerId = uuidInput(parts[parts.length - 1]);

    if (!providerId) {
      throw new Error("Provider ID is required");
    }

    const { getProviderApplicationDetails } =
      await import("@/lib/server/admin-provider-actions");

    const result = await getProviderApplicationDetails(providerId);

    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// APPROVE / REJECT
// ADMIN ONLY
// ========================================

export async function PATCH(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");

    await requireAdminUserId(request);

    const url = new URL(request.url);

    const parts = url.pathname.split("/").filter(Boolean);

    const providerId = uuidInput(parts[parts.length - 1]);

    if (!providerId) {
      throw new Error("Provider ID is required");
    }

    const body = await readJsonObject(request);

    const action = String(body.action ?? "");

    if (action === "approve") {
      const { approveProviderApplication } =
        await import("@/lib/server/admin-provider-actions");

      const application = await approveProviderApplication(providerId);

      return Response.json({
        success: true,
        application,
      });
    }

    if (action === "reject") {
      const { rejectProviderApplication } =
        await import("@/lib/server/admin-provider-actions");

      const application = await rejectProviderApplication(
        providerId,
        String(body.reason ?? ""),
      );

      return Response.json({
        success: true,
        application,
      });
    }

    throw new Error("Invalid action");
  } catch (error) {
    return apiErrorResponse(error);
  }
}
