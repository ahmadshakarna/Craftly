/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, readJsonObject } from "@/lib/server/http";
// ========================================
// REVIEWS API
// ========================================

// ========================================
// GET REVIEW / PROVIDER SUMMARY
// ========================================

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);

    const providerId = url.searchParams.get("providerId");

    // =====================================
    // PUBLIC PROVIDER REVIEW SUMMARY
    // =====================================

    if (providerId) {
      const { getProviderReviewSummary } =
        await import("@/lib/server/booking-actions");

      const summary = await getProviderReviewSummary(providerId);

      return Response.json({
        summary,
      });
    }

    // =====================================
    // CUSTOMER'S REVIEW FOR A BOOKING
    // =====================================

    const bookingId = url.searchParams.get("bookingId");

    if (!bookingId) {
      return Response.json(
        {
          error: "Booking id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { requireUserId } = await import("@/lib/server/auth");

    const customerId = await requireUserId(request);

    const { getCustomerBookingReview } =
      await import("@/lib/server/booking-actions");

    const review = await getCustomerBookingReview(bookingId, customerId);

    return Response.json({
      review,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// CREATE REVIEW
// ========================================

export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const customerId = await requireUserId(request);

    const body = await readJsonObject(request);

    const bookingId = typeof body.bookingId === "string" ? body.bookingId : "";

    const rating = Number(body.rating);

    const comment = typeof body.comment === "string" ? body.comment : null;

    if (!bookingId) {
      return Response.json(
        {
          error: "Booking id is required",
        },
        {
          status: 400,
        },
      );
    }

    const { createCustomerBookingReview } =
      await import("@/lib/server/booking-actions");

    const review = await createCustomerBookingReview({
      bookingId,

      // Clerk server-side
      customerId,

      rating,
      comment,
    });

    return Response.json(
      {
        review,
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
