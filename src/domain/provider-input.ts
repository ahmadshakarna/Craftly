/** Shared strict parsing rejects coercions such as Boolean("false") and null list items. */
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid application data");
  return value as Record<string, unknown>;
}

/** Keep this parser independent of DB/auth so malformed payload regressions are testable. */
export function parseServiceSelections(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100)
    throw new Error("Select at least one service");
  return value.map((entry) => {
    const item = object(entry);
    if (
      typeof item.serviceId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        item.serviceId,
      )
    )
      throw new Error("One or more services are invalid");
    if (
      typeof item.priceAgorot !== "number" ||
      !Number.isInteger(item.priceAgorot) ||
      item.priceAgorot <= 0 ||
      item.priceAgorot > 100_000_000
    )
      throw new Error("Enter a valid price for every service");
    return { serviceId: item.serviceId, priceAgorot: item.priceAgorot };
  });
}

/** Require exactly one typed entry for each day; business time validation remains in the action. */
export function parseWeeklySchedule(value: unknown) {
  if (!Array.isArray(value) || value.length !== 7)
    throw new Error("Working hours must contain all 7 days");
  const seen = new Set<number>();
  return value.map((entry) => {
    const item = object(entry);
    if (
      typeof item.dayOfWeek !== "number" ||
      !Number.isInteger(item.dayOfWeek) ||
      item.dayOfWeek < 0 ||
      item.dayOfWeek > 6 ||
      seen.has(item.dayOfWeek)
    )
      throw new Error("Invalid day of week");
    seen.add(item.dayOfWeek);
    if (typeof item.isAvailable !== "boolean")
      throw new Error("Invalid working time");
    if (
      item.isAvailable &&
      (typeof item.startTime !== "string" || typeof item.endTime !== "string")
    )
      throw new Error("Invalid working time");
    return {
      dayOfWeek: item.dayOfWeek,
      isAvailable: item.isAvailable,
      startTime: item.isAvailable ? (item.startTime as string) : null,
      endTime: item.isAvailable ? (item.endTime as string) : null,
    };
  });
}
