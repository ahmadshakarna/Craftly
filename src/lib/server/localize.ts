/** Localize catalog records at the boundary, preserving provider/customer identity fields. */
export function localizeCatalog(value: unknown, language: string): unknown {
  if (Array.isArray(value))
    return value.map((item) => localizeCatalog(item, language));
  if (!value || typeof value !== "object") return value;
  const item = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(item))
    output[key] = localizeCatalog(child, language);
  const arabic = language.toLowerCase().startsWith("ar");
  for (const field of [
    "name",
    "description",
    "serviceName",
    "serviceDescription",
    "categoryName",
  ]) {
    const preferred = item[`${field}${arabic ? "Ar" : "En"}`];
    const fallback = item[`${field}En`];
    if (typeof preferred === "string" && preferred.trim())
      output[field] = preferred;
    else if (typeof fallback === "string" && fallback.trim())
      output[field] = fallback;
  }
  return output;
}

/** Only catalog APIs use this; authenticated booking/profile responses stay explicitly scoped. */
export function catalogResponse(value: unknown, request: Request) {
  return Response.json(
    localizeCatalog(value, request.headers.get("accept-language") ?? "en"),
    { headers: { Vary: "Accept-Language", "Cache-Control": "no-store" } },
  );
}
