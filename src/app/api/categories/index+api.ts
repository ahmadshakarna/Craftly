import { catalogResponse } from "@/lib/server/localize";
/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { listCategories } = await import("@/lib/server/category-actions");

    const categories = await listCategories();

    return catalogResponse({ categories }, request);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
