/** Legacy grocery endpoints are retired: they had no ownership boundary. */
export function PATCH() {
  return Response.json(
    { error: "This endpoint has been retired" },
    { status: 410 },
  );
}
export function DELETE() {
  return Response.json(
    { error: "This endpoint has been retired" },
    { status: 410 },
  );
}
