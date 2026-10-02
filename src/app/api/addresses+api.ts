import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { getSavedAddresses } =
      await import("@/lib/server/launch-operations");
    return Response.json(
      { addresses: await getSavedAddresses(user) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { saveAddress, consumeQuota } =
      await import("@/lib/server/launch-operations");
    await consumeQuota(user, "addresses", 40);
    return Response.json(
      { address: await saveAddress(user, await readJsonObject(request)) },
      { status: 201 },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
export async function DELETE(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const body = await readJsonObject(request);
    const { removeAddress } = await import("@/lib/server/launch-operations");
    await removeAddress(user, String(body.id ?? ""));
    return Response.json({ success: true });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
