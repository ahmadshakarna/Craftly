/** Expected errors carry an HTTP status; unexpected failures never expose DB/SDK internals. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Bound request size before parsing. Native clients need not send Content-Length. */
export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  const limit = 32 * 1024;
  if (Number(request.headers.get("content-length")) > limit)
    throw new ApiError(413, "Request body is too large");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "A JSON object is required");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new ApiError(413, "Request body is too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new ApiError(400, "A JSON object is required");
  return body as Record<string, unknown>;
}

/** Text validation is shared across commands so malformed values cannot reach .trim()/SQL. */
export function textInput(
  value: unknown,
  field: string,
  maxLength: number,
  required = true,
): string {
  if (value === undefined || value === null) {
    if (!required) return "";
    throw new ApiError(400, `${field} is required`);
  }
  if (typeof value !== "string")
    throw new ApiError(400, `${field} must be text`);
  const text = value.trim();
  if (required && !text) throw new ApiError(400, `${field} is required`);
  if (text.length > maxLength) throw new ApiError(400, `${field} is too long`);
  return text;
}

/** UUID validation turns malformed route/query parameters into a client error. */
export function uuidInput(value: unknown, field = "ID"): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw new ApiError(400, `Invalid ${field}`);
  return value;
}

/** Map legacy domain messages centrally while actions move to typed errors. */
export function apiErrorResponse(
  error: unknown,
  fallback = "Unable to complete request",
) {
  if (error instanceof ApiError)
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  const message = error instanceof Error ? error.message : "";
  if (message === "Invalid application data")
    return Response.json(
      { error: message },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  const expected =
    /^(Unauthorized|Forbidden|Missing required booking information|Invalid booking (date|time|action)|Provider is not available on this day|Selected time is outside provider working hours|This time slot is already booked|This service is not available from this provider|Booking not found|This booking can no longer be cancelled|This booking has already been reviewed|Only completed bookings can be reviewed|Rating must be between 1 and 5|Review comment is too long|Only pending bookings can be (accepted|rejected)|Booking must be confirmed first|Provider must be on the way first|Job must be in progress first|Provider account (not found|is not approved|is inactive)|Provider application not found|Save your personal information first|Application is already under review|Provider( account)? is already approved|Full name is required|Phone number is required|City is required|Invalid experience years|Select at least one service|Enter a valid price for every service|One or more services are invalid|Working hours must contain all 7 days|Invalid day of week|Duplicate day found|Start and end times are required for available days|Invalid working time|End time must be after start time|Select at least one working day|All services must have a valid price|Complete your working hours|Application not found or no longer pending|Rejection reason is required|Booking ID is required|Booking id is required|Provider id and booking date are required)$/;
  let status = 500;
  if (expected.test(message)) {
    status =
      message === "Unauthorized"
        ? 401
        : message === "Forbidden" || message.startsWith("Provider account")
          ? 403
          : message === "Booking not found" ||
              message === "Provider application not found"
            ? 404
            : message.includes("already booked") ||
                message.includes("already been reviewed") ||
                message.includes("no longer pending")
              ? 409
              : 400;
  }
  if (status === 500)
    console.error("Unhandled API failure", {
      name: error instanceof Error ? error.name : "Unknown",
    });
  return Response.json(
    { error: status === 500 ? fallback : message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
