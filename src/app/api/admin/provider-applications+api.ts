/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse } from "@/lib/server/http";
// ========================================
// GET PENDING PROVIDER APPLICATIONS
// ADMIN ONLY
// ========================================

export async function GET(request: Request) {
  try {
    const { requireAdminUserId } = await import("@/lib/server/auth");

    // إذا المستخدم مش Admin
    // الطلب يتوقف هنا
    await requireAdminUserId(request);

    const { listPendingProviderApplications } =
      await import("@/lib/server/admin-provider-actions");

    const applications = await listPendingProviderApplications();

    return Response.json({
      applications,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
