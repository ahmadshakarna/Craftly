import { catalogResponse } from "@/lib/server/localize";
/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, uuidInput } from "@/lib/server/http";
export async function GET(request: Request, { id }: { id: string }) {
  try {
    uuidInput(id);
    if (!id) {
      return Response.json(
        {
          error: "Provider id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { getProviderById } = await import("@/lib/server/provider-actions");

    const result = await getProviderById(id);

    if (!result) {
      return Response.json(
        {
          error: "Provider not found",
        },
        {
          status: 404,
        },
      );
    }

    return catalogResponse(result, request);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
