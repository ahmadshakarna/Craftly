/** Legacy grocery endpoints are retired: they had no ownership boundary. */
export function GET() {
  return Response.json(
    { error: "This endpoint has been retired" },
    { status: 410 },
  );
}
export function POST() {
  return Response.json(
    { error: "This endpoint has been retired" },
    { status: 410 },
  );
}
