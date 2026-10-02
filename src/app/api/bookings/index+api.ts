/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import {
  apiErrorResponse,
  readJsonObject,
  textInput,
  uuidInput,
} from "@/lib/server/http";
export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    // العميل الحقيقي يؤخذ من Clerk
    // وليس من body
    const customerId = await requireUserId(request);
    const { requireAccountConsent } =
      await import("@/lib/server/account-actions");
    await requireAccountConsent(customerId);

    const body = await readJsonObject(request);

    const { providerId, serviceId, bookingDate, startTime, address, notes } =
      body;

    const { createBooking } = await import("@/lib/server/booking-actions");

    const booking = await createBooking({
      customerId,
      providerId: uuidInput(providerId, "provider ID"),
      serviceId: uuidInput(serviceId, "service ID"),
      bookingDate: textInput(bookingDate, "Booking date", 10),
      startTime: textInput(startTime, "Booking time", 5),
      address: textInput(address, "Address", 500),
      notes: textInput(notes, "Notes", 2000, false),
      contactPhone: textInput(body.contactPhone, "Contact phone", 16, false),
      vehicle: body.vehicle,
      location: body.location,
      returnLocation: body.returnLocation,
    });

    return Response.json(
      {
        booking,
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// GET BOOKINGS / BOOKED TIME SLOTS
// ========================================

export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    // يجب أن يكون المستخدم مسجل دخول
    // سواء لجلب حجوزاته أو لمعرفة
    // الأوقات المحجوزة عند مقدم الخدمة.
    const customerId = await requireUserId(request);

    const url = new URL(request.url);

    const providerId = url.searchParams.get("providerId");

    const bookingDate = url.searchParams.get("bookingDate");

    // =====================================
    // PROVIDER BOOKED TIME SLOTS
    // =====================================

    if (providerId && bookingDate) {
      const { listProviderBookedTimeSlots } =
        await import("@/lib/server/booking-actions");

      const bookedTimes = await listProviderBookedTimeSlots(
        providerId,
        bookingDate,
      );

      return Response.json({
        bookedTimes,
      });
    }

    // =====================================
    // MY BOOKINGS
    // =====================================

    const { listCustomerBookings } =
      await import("@/lib/server/booking-actions");

    const bookings = await listCustomerBookings(customerId);

    return Response.json({
      bookings,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
