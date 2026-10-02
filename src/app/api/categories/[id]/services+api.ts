import { catalogResponse } from "@/lib/server/localize";
/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, uuidInput } from "@/lib/server/http";
export async function GET(request: Request, { id }: { id: string }) {
  try {
    uuidInput(id);
    if (!id) {
      return Response.json(
        {
          error: "Category id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { getCategoryWithServices } =
      await import("@/lib/server/service-actions");

    const result = await getCategoryWithServices(id);

    if (!result) {
      return Response.json(
        {
          error: "Category not found",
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
