/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { parseServiceSelections } from "@/domain/provider-input";
import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const { getProviderApplicationServices } =
      await import("@/lib/server/provider-application-actions");

    const result = await getProviderApplicationServices(userId);

    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const userId = await requireUserId(request);

    const body = await readJsonObject(request);

    const selections = parseServiceSelections(body.services);

    const { saveProviderApplicationServices } =
      await import("@/lib/server/provider-application-actions");

    const result = await saveProviderApplicationServices(userId, selections);

    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
