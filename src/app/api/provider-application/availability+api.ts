/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { parseWeeklySchedule } from "@/domain/provider-input";
import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
// ========================================
// GET WORKING HOURS
// ========================================

export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const { getProviderApplicationAvailability } =
      await import("@/lib/server/provider-application-actions");

    const result = await getProviderApplicationAvailability(userId);

    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// SAVE WORKING HOURS
// ========================================

export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const body = await readJsonObject(request);

    const schedule = parseWeeklySchedule(body.schedule);

    const { saveProviderApplicationAvailability } =
      await import("@/lib/server/provider-application-actions");

    const result = await saveProviderApplicationAvailability(userId, schedule);

    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
