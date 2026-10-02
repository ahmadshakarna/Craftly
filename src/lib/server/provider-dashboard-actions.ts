/** Server-only persistence and business operations. Never import into a client component. */
import {
  nextBookingStatus,
  type ProviderBookingAction,
} from "@/domain/booking-status";
import { ApiError, uuidInput } from "./http";
import { and, desc, eq } from "drizzle-orm";

import { db } from "./db/client";

import { bookings, categories, serviceProviders, services } from "./db/schema";

// ========================================
// GET APPROVED PROVIDER
// ========================================

export const getApprovedProviderByUserId = async (clerkUserId: string) => {
  const rows = await db
    .select()
    .from(serviceProviders)
    .where(eq(serviceProviders.clerkUserId, clerkUserId))
    .limit(1);

  const provider = rows[0];

  if (!provider) {
    throw new Error("Provider account not found");
  }

  if (provider.approvalStatus !== "approved") {
    throw new Error("Provider account is not approved");
  }

  if (!provider.isActive) {
    throw new Error("Provider account is inactive");
  }

  return provider;
};

// ========================================
// GET PROVIDER DASHBOARD
// ========================================

export const getProviderDashboard = async (clerkUserId: string) => {
  const provider = await getApprovedProviderByUserId(clerkUserId);

  const bookingRows = await db
    .select({
      booking: {
        id: bookings.id,

        customerId: bookings.customerId,

        providerId: bookings.providerId,

        serviceId: bookings.serviceId,

        priceAgorot: bookings.priceAgorot,

        bookingDate: bookings.bookingDate,

        startTime: bookings.startTime,

        address: bookings.address,
        contactPhone: bookings.contactPhone,

        notes: bookings.notes,

        status: bookings.status,

        createdAt: bookings.createdAt,

        updatedAt: bookings.updatedAt,
      },

      service: {
        id: services.id,

        name: services.name,

        slug: services.slug,

        icon: services.icon,
      },

      category: {
        id: categories.id,

        name: categories.name,

        slug: categories.slug,
      },
    })

    .from(bookings)

    .innerJoin(services, eq(bookings.serviceId, services.id))

    .innerJoin(categories, eq(services.categoryId, categories.id))

    .where(eq(bookings.providerId, provider.id))

    .orderBy(desc(bookings.createdAt));

  // =====================================
  // STATS
  // =====================================

  const stats = {
    total: bookingRows.length,

    pending: bookingRows.filter((item) => item.booking.status === "pending")
      .length,

    confirmed: bookingRows.filter((item) => item.booking.status === "confirmed")
      .length,

    inProgress: bookingRows.filter(
      (item) =>
        item.booking.status === "on_the_way" ||
        item.booking.status === "in_progress",
    ).length,

    completed: bookingRows.filter((item) => item.booking.status === "completed")
      .length,

    cancelled: bookingRows.filter((item) => item.booking.status === "cancelled")
      .length,
  };

  return {
    provider,
    stats,
    bookings: bookingRows,
  };
};

// ========================================
// UPDATE PROVIDER BOOKING STATUS
// ========================================

export const updateProviderBookingStatus = async (
  clerkUserId: string,
  bookingId: string,
  action: ProviderBookingAction,
) => {
  uuidInput(bookingId, "booking ID");
  const provider = await getApprovedProviderByUserId(clerkUserId);

  const rows = await db
    .select()
    .from(bookings)
    .where(
      and(eq(bookings.id, bookingId), eq(bookings.providerId, provider.id)),
    )
    .limit(1);

  const booking = rows[0];

  if (!booking) {
    throw new Error("Booking not found");
  }

  const nextStatus = nextBookingStatus(booking.status, action);

  const updated = await db
    .update(bookings)
    .set({
      status: nextStatus,

      updatedAt: new Date(),
    })
    .where(
      // Compare-and-set: stale actions cannot overwrite another user's transition.
      and(
        eq(bookings.id, bookingId),
        eq(bookings.providerId, provider.id),
        eq(bookings.status, booking.status),
      ),
    )
    .returning();

  if (!updated[0])
    throw new ApiError(409, "Booking changed. Refresh and try again");
  return updated[0];
};
