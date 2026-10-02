import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db/client";
import { bookings, notifications, supportRequests } from "./db/schema";
import { ApiError, textInput, uuidInput } from "./http";

/** Notification records contain only a booking reference/status, not addresses or contact details. */
export function listNotifications(userId: string) {
  return db
    .select({
      id: notifications.id,
      bookingId: notifications.bookingId,
      customerBooking: sql<boolean>`${bookings.customerId} = ${userId}`,
      status: notifications.status,
      isRead: notifications.isRead,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .leftJoin(bookings, eq(notifications.bookingId, bookings.id))
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(100);
}

/** Mark only this authenticated user's inbox; client-provided user IDs are never accepted. */
export async function markNotificationsRead(userId: string) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(eq(notifications.userId, userId), eq(notifications.isRead, false)),
    );
}

/** Support history is scoped to its author; the admin path is authenticated separately in its API. */
export function listSupportRequests(userId: string | null) {
  return db
    .select()
    .from(supportRequests)
    .where(userId ? eq(supportRequests.customerId, userId) : undefined)
    .orderBy(desc(supportRequests.createdAt))
    .limit(100);
}

/** Validate booking ownership before recording a complaint; plain text is rendered as text in UI. */
export async function createSupportRequest(
  userId: string,
  input: Record<string, unknown>,
) {
  const subject = textInput(input.subject, "Subject", 120);
  const message = textInput(input.message, "Message", 3000);
  if (message.length < 10)
    throw new ApiError(
      400,
      "Please describe the issue in at least 10 characters",
    );
  let bookingId: string | null = null;
  if (input.bookingId) {
    bookingId = uuidInput(input.bookingId, "booking ID");
    const owned = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, userId)))
      .limit(1);
    if (!owned.length) throw new ApiError(404, "Booking not found");
  }
  // Limit repeated submissions by an authenticated identity, using the persisted ledger.
  const recent = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(supportRequests)
    .where(
      and(
        eq(supportRequests.customerId, userId),
        sql`${supportRequests.createdAt} > now() - interval '1 hour'`,
      ),
    );
  if (recent[0].count >= 5)
    throw new ApiError(429, "Too many requests. Please try again later");
  try {
    const [request] = await db
      .insert(supportRequests)
      .values({ customerId: userId, bookingId, subject, message })
      .returning();
    return request;
  } catch (error) {
    // The DB trigger catches simultaneous submissions after the optimistic count above.
    const cause =
      error instanceof Error && "cause" in error ? error.cause : error;
    if (
      typeof cause === "object" &&
      cause !== null &&
      "code" in cause &&
      cause.code === "P0001"
    )
      throw new ApiError(429, "Too many requests. Please try again later");
    throw error;
  }
}

/** Resolve once with a visible explanation; concurrent administrators cannot overwrite a resolution. */
export async function resolveSupportRequest(id: unknown, resolution: unknown) {
  const requestId = uuidInput(id, "request ID");
  const explanation = textInput(resolution, "Resolution", 3000);
  const [request] = await db
    .update(supportRequests)
    .set({ status: "resolved", resolution: explanation, updatedAt: new Date() })
    .where(
      and(
        eq(supportRequests.id, requestId),
        eq(supportRequests.status, "open"),
      ),
    )
    .returning();
  if (!request)
    throw new ApiError(409, "Request was already resolved or is unavailable");
  return request;
}
