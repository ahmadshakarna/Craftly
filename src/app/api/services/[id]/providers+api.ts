import { catalogResponse } from "@/lib/server/localize";
/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, uuidInput } from "@/lib/server/http";
export async function GET(request: Request, { id }: { id: string }) {
  try {
    uuidInput(id);
    if (!id) {
      return Response.json(
        {
          error: "Service id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { getProvidersByService } =
      await import("@/lib/server/provider-actions");

    const providers = await getProvidersByService(id);

    return catalogResponse({ providers }, request);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
