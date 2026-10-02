import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function GET(request: Request, { id }: { id: string }) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const { getVehicleJob } = await import("@/lib/server/vehicle-actions");
    return Response.json(
      { vehicle: await getVehicleJob(await requireUserId(request), id) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
export async function PATCH(request: Request, { id }: { id: string }) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const userId = await requireUserId(request);
    const { updateVehicleJob } = await import("@/lib/server/vehicle-actions");
    return Response.json(
      {
        vehicle: await updateVehicleJob(
          userId,
          id,
          await readJsonObject(request),
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
