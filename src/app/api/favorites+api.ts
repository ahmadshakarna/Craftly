import {
  apiErrorResponse,
  readJsonObject,
  uuidInput,
  ApiError,
} from "@/lib/server/http";
export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const { databaseSql } = await import("@/lib/server/db/client");
    const items =
      await databaseSql`SELECT s.id,s.slug,s.name FROM favorite_services f JOIN services s ON s.id=f.service_id JOIN categories c ON c.id=s.category_id WHERE f.user_id=${user} AND s.is_active AND c.is_active ORDER BY f.created_at DESC LIMIT 50`;
    return Response.json(
      { items },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return apiErrorResponse(e);
  }
}
export async function PUT(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");
    const user = await requireUserId(request);
    const body = await readJsonObject(request),
      id = uuidInput(body.serviceId);
    if (typeof body.favorite !== "boolean")
      throw new ApiError(400, "Choose favorite state");
    const { databaseSql } = await import("@/lib/server/db/client");
    if (body.favorite) {
      const result = await databaseSql.transaction([
        databaseSql`SELECT pg_advisory_xact_lock(hashtextextended(${user},0))`,
        databaseSql`INSERT INTO favorite_services(user_id,service_id) SELECT ${user},s.id FROM services s WHERE s.id=${id}::uuid AND s.is_active AND (SELECT count(*) FROM favorite_services WHERE user_id=${user})<50 ON CONFLICT DO NOTHING RETURNING service_id`,
      ]);
      if (!result[1].length) {
        const existing =
          await databaseSql`SELECT service_id FROM favorite_services WHERE user_id=${user} AND service_id=${id}::uuid`;
        if (!existing.length)
          throw new ApiError(409, "Favorite unavailable or limit reached");
      }
    } else
      await databaseSql`DELETE FROM favorite_services WHERE user_id=${user} AND service_id=${id}::uuid`;
    return Response.json({ success: true });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
