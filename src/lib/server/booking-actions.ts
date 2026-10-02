/** Server-only persistence and business operations. Never import into a client component. */
import {
  buildTimeSlots,
  isFutureSlot,
  isValidBookingDate,
  slotsOverlap,
} from "@/domain/booking-rules";
import { parseGeoPoint, distanceKm, type GeoPoint } from "@/domain/location";
import { canCancelBooking } from "@/domain/booking-status";
import { ApiError, textInput, uuidInput } from "./http";
import { and, desc, eq, ne } from "drizzle-orm";

import { db, databaseSql } from "./db/client";
import { VEHICLE_SERVICE } from "@/domain/vehicle-job";
import { parseVehicleDetails } from "./vehicle-actions";

import {
  bookings,
  categories,
  providerAvailability,
  providerServices,
  reviews,
  serviceProviders,
  services,
} from "./db/schema";

type CreateBookingInput = {
  // هذا لا يأتي من العميل مباشرة.
  // API يمرره بعد استخراجه من Clerk.
  customerId: string;

  providerId: string;
  serviceId: string;

  bookingDate: string;
  startTime: string;

  address: string;
  notes?: string | null;
  contactPhone?: string | null;
  vehicle?: unknown;
  location?: unknown;
  returnLocation?: unknown;
};

// ========================================
// POSTGRES ERROR HELPERS
// ========================================

const getPostgresErrorCode = (error: unknown) => {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  const directCode = (
    error as {
      code?: unknown;
    }
  ).code;

  if (typeof directCode === "string") {
    return directCode;
  }

  const cause = (
    error as {
      cause?: unknown;
    }
  ).cause;

  if (typeof cause === "object" && cause !== null) {
    const causeCode = (
      cause as {
        code?: unknown;
      }
    ).code;

    if (typeof causeCode === "string") {
      return causeCode;
    }
  }

  return null;
};

// ========================================
// CREATE BOOKING
// ========================================

export const createBooking = async (input: CreateBookingInput) => {
  const {
    customerId,
    providerId,
    serviceId,
    bookingDate,
    startTime,
    address,
    notes,
  } = input;

  let location: GeoPoint | null, returnLocation: GeoPoint | null;
  try {
    location = parseGeoPoint(input.location);
    returnLocation = parseGeoPoint(input.returnLocation);
  } catch {
    throw new ApiError(400, "Invalid location");
  }
  if (returnLocation && !location)
    throw new ApiError(400, "Choose a collection location first");
  uuidInput(providerId, "provider ID");
  uuidInput(serviceId, "service ID");
  const cleanAddress = textInput(address, "Address", 500);
  const cleanNotes = textInput(notes, "Notes", 2000, false);
  const phone =
    textInput(input.contactPhone, "Contact phone", 16, false) || null;
  if (phone && !/^\+[1-9]\d{7,14}$/.test(phone))
    throw new ApiError(400, "Use an international contact phone number");

  // =====================================
  // BASIC VALIDATION
  // =====================================

  if (
    !customerId ||
    !providerId ||
    !serviceId ||
    !bookingDate ||
    !startTime ||
    !address?.trim()
  ) {
    throw new Error("Missing required booking information");
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  if (!dateRegex.test(bookingDate) || !isValidBookingDate(bookingDate)) {
    throw new Error("Invalid booking date");
  }

  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

  const requestedTime = startTime;

  if (!timeRegex.test(requestedTime)) {
    throw new Error("Invalid booking time");
  }

  if (!isFutureSlot(bookingDate, requestedTime))
    throw new ApiError(400, "Booking time must be in the future");

  // =====================================
  // PROVIDER + SERVICE RELATION
  // =====================================

  const providerServiceRows = await db
    .select({
      providerServiceId: providerServices.id,

      priceAgorot: providerServices.priceAgorot,

      providerId: serviceProviders.id,

      serviceId: services.id,
      serviceSlug: services.slug,
    })
    .from(providerServices)

    .innerJoin(
      serviceProviders,
      eq(providerServices.providerId, serviceProviders.id),
    )

    .innerJoin(services, eq(providerServices.serviceId, services.id))
    .innerJoin(categories, eq(services.categoryId, categories.id))

    .where(
      and(
        eq(providerServices.providerId, providerId),

        eq(providerServices.serviceId, serviceId),

        eq(providerServices.isAvailable, true),

        eq(serviceProviders.isActive, true),

        // لا يمكن الحجز عند مقدم خدمة
        // غير معتمد
        eq(serviceProviders.approvalStatus, "approved"),

        eq(services.isActive, true),
        eq(categories.isActive, true),
      ),
    )

    .limit(1);

  const providerService = providerServiceRows[0];

  if (!providerService) {
    throw new Error("This service is not available from this provider");
  }
  const vehicle =
    providerService.serviceSlug === VEHICLE_SERVICE
      ? parseVehicleDetails(input.vehicle)
      : null;
  if (vehicle && !phone)
    throw new ApiError(400, "A contact phone is required for vehicle pickup");
  if (!vehicle && input.vehicle != null)
    throw new ApiError(400, "Vehicle details do not apply to this service");

  const work =
    await databaseSql`SELECT coverage_center,coverage_radius_km FROM provider_work_settings WHERE provider_id=${providerId}::uuid`;
  if (work[0]?.coverage_center) {
    if (!location)
      throw new ApiError(400, "Select a location to verify provider coverage");
    if (
      distanceKm(location, work[0].coverage_center as GeoPoint) >
        Number(work[0].coverage_radius_km) ||
      (returnLocation &&
        distanceKm(returnLocation, work[0].coverage_center as GeoPoint) >
          Number(work[0].coverage_radius_km))
    )
      throw new ApiError(400, "Address is outside provider coverage");
  }
  if (!vehicle && returnLocation)
    throw new ApiError(400, "Return location applies to vehicle pickup only");
  // =====================================
  // GET DAY OF WEEK
  // =====================================

  const bookingDateObject = new Date(`${bookingDate}T12:00:00Z`);

  if (Number.isNaN(bookingDateObject.getTime())) {
    throw new Error("Invalid booking date");
  }

  const dayOfWeek = bookingDateObject.getUTCDay();

  // =====================================
  // PROVIDER AVAILABILITY
  // =====================================

  const availabilityRows = await db
    .select()
    .from(providerAvailability)

    .where(
      and(
        eq(providerAvailability.providerId, providerId),

        eq(providerAvailability.dayOfWeek, dayOfWeek),

        eq(providerAvailability.isAvailable, true),
      ),
    )

    .limit(1);

  const availability = availabilityRows[0];

  if (!availability || !availability.startTime || !availability.endTime) {
    throw new Error("Provider is not available on this day");
  }

  const availableStart = availability.startTime.slice(0, 5);

  const availableEnd = availability.endTime.slice(0, 5);

  if (!buildTimeSlots(availableStart, availableEnd).includes(requestedTime)) {
    throw new Error("Selected time is outside provider working hours");
  }

  // =====================================
  // PREVENT DOUBLE BOOKING
  // =====================================

  const existingBooking = await db
    .select({
      startTime: bookings.startTime,
    })
    .from(bookings)

    .where(
      and(
        eq(bookings.providerId, providerId),

        eq(bookings.bookingDate, bookingDate),

        // Check every active interval; the DB exclusion constraint closes the race.

        ne(bookings.status, "cancelled"),
      ),
    );

  if (
    existingBooking.some((booking) =>
      slotsOverlap(booking.startTime, requestedTime),
    )
  ) {
    throw new Error("This time slot is already booked");
  }

  // =====================================
  // CREATE
  // =====================================

  try {
    {
      const id = crypto.randomUUID();
      // Serialize against price/schedule edits, then commit the booking and private details together.
      await databaseSql.transaction([
        databaseSql`SELECT id FROM service_providers WHERE id=${providerId}::uuid FOR UPDATE`,
        databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM provider_services ps JOIN service_providers p ON p.id=ps.provider_id JOIN services s ON s.id=ps.service_id JOIN categories c ON c.id=s.category_id WHERE ps.provider_id=${providerId}::uuid AND ps.service_id=${serviceId}::uuid AND ps.is_available AND ps.price_agorot=${providerService.priceAgorot} AND p.is_active AND p.approval_status='approved' AND s.is_active AND c.is_active) THEN 1 ELSE 0 END`,
        databaseSql`SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM provider_availability WHERE provider_id=${providerId}::uuid AND day_of_week=${dayOfWeek} AND is_available AND ${requestedTime}::time>=start_time AND extract(epoch FROM ${requestedTime}::time)+3600<=extract(epoch FROM end_time) AND mod(extract(epoch FROM ${requestedTime}::time)-extract(epoch FROM start_time),3600)=0) THEN 1 ELSE 0 END`,
        databaseSql`INSERT INTO bookings(id,customer_id,provider_id,service_id,price_agorot,booking_date,start_time,address,contact_phone,notes)
          VALUES(${id}::uuid,${customerId},${providerId}::uuid,${serviceId}::uuid,${providerService.priceAgorot},${bookingDate},${requestedTime}::time,${cleanAddress},${phone},${cleanNotes || null})`,
        ...(vehicle
          ? [
              databaseSql`INSERT INTO vehicle_jobs(booking_id,make_model,plate,problem,return_address) VALUES(${id}::uuid,${vehicle.makeModel},${vehicle.plate},${vehicle.problem},${vehicle.returnAddress})`,
            ]
          : []),
        ...(location
          ? [
              databaseSql`INSERT INTO booking_locations(booking_id,collection,return_location) VALUES(${id}::uuid,${JSON.stringify(location)}::jsonb,${returnLocation ? JSON.stringify(returnLocation) : null}::jsonb)`,
            ]
          : []),
      ]);
      return (
        await db.select().from(bookings).where(eq(bookings.id, id)).limit(1)
      )[0];
    }
  } catch (error) {
    // PostgreSQL:
    // 23505 = unique_violation
    //
    // هذا هو خط الدفاع النهائي
    // إذا وصل طلبان لنفس الموعد
    // بنفس اللحظة وتجاوزا فحص SELECT.
    if (["23505", "23P01"].includes(getPostgresErrorCode(error) ?? "")) {
      throw new Error("This time slot is already booked");
    }
    if (
      ["22012", "23514", "40001", "40P01"].includes(
        getPostgresErrorCode(error) ?? "",
      )
    )
      throw new ApiError(
        409,
        "Provider availability or price changed. Refresh before booking",
      );

    throw error;
  }
};

// ========================================
// LIST PROVIDER BOOKED TIME SLOTS
// ========================================

export const listProviderBookedTimeSlots = async (
  providerId: string,
  bookingDate: string,
) => {
  if (!providerId || !bookingDate) {
    throw new Error("Provider id and booking date are required");
  }

  uuidInput(providerId, "provider ID");
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  if (!dateRegex.test(bookingDate) || !isValidBookingDate(bookingDate)) {
    throw new Error("Invalid booking date");
  }

  const rows = await db
    .select({
      startTime: bookings.startTime,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.providerId, providerId),

        eq(bookings.bookingDate, bookingDate),

        ne(bookings.status, "cancelled"),
      ),
    );

  return rows.map((row) => row.startTime.slice(0, 5));
};

// ========================================
// LIST CUSTOMER BOOKINGS
// ========================================

export const listCustomerBookings = async (customerId: string) => {
  if (!customerId) {
    throw new Error("Customer id is required");
  }

  const rows = await db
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

        // FIX:
        // كان مربوط services.slug
        slug: categories.slug,
      },

      provider: {
        id: serviceProviders.id,

        fullName: serviceProviders.fullName,

        city: serviceProviders.city,

        isVerified: serviceProviders.isVerified,
      },
    })

    .from(bookings)

    .innerJoin(services, eq(bookings.serviceId, services.id))

    .innerJoin(categories, eq(services.categoryId, categories.id))

    .innerJoin(serviceProviders, eq(bookings.providerId, serviceProviders.id))

    .where(eq(bookings.customerId, customerId))

    .orderBy(desc(bookings.createdAt));

  return rows;
};

// ========================================
// GET CUSTOMER BOOKING BY ID
// ========================================

export const getCustomerBookingById = async (
  bookingId: string,
  customerId: string,
) => {
  uuidInput(bookingId, "booking ID");
  if (!bookingId || !customerId) {
    return null;
  }

  const rows = await db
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
        revision: bookings.revision,
      },

      service: {
        id: services.id,

        name: services.name,

        slug: services.slug,

        description: services.description,

        icon: services.icon,
      },

      category: {
        id: categories.id,

        name: categories.name,

        // FIX:
        // كان مربوط services.slug
        slug: categories.slug,
      },

      provider: {
        id: serviceProviders.id,

        fullName: serviceProviders.fullName,

        phone: serviceProviders.phone,

        city: serviceProviders.city,

        isVerified: serviceProviders.isVerified,
      },
    })

    .from(bookings)

    .innerJoin(services, eq(bookings.serviceId, services.id))

    .innerJoin(categories, eq(services.categoryId, categories.id))

    .innerJoin(serviceProviders, eq(bookings.providerId, serviceProviders.id))

    .where(
      and(
        eq(bookings.id, bookingId),

        // المستخدم لا يستطيع
        // فتح حجز مستخدم آخر
        eq(bookings.customerId, customerId),
      ),
    )

    .limit(1);

  return rows[0] ?? null;
};

// ========================================
// CANCEL CUSTOMER BOOKING
// ========================================

export const cancelCustomerBooking = async (
  bookingId: string,
  customerId: string,
) => {
  uuidInput(bookingId, "booking ID");
  if (!bookingId || !customerId) {
    throw new Error("Booking not found");
  }

  const currentRows = await db
    .select({
      id: bookings.id,

      status: bookings.status,
    })

    .from(bookings)

    .where(
      and(
        eq(bookings.id, bookingId),

        // العميل الموثق فقط
        eq(bookings.customerId, customerId),
      ),
    )

    .limit(1);

  const current = currentRows[0];

  if (!current) {
    throw new Error("Booking not found");
  }

  // العميل يستطيع الإلغاء فقط
  // قبل بدء تنفيذ الخدمة
  if (!canCancelBooking(current.status)) {
    throw new Error("This booking can no longer be cancelled");
  }

  const rows = await db
    .update(bookings)

    .set({
      status: "cancelled",

      updatedAt: new Date(),
    })

    .where(
      and(
        eq(bookings.id, bookingId),

        eq(bookings.customerId, customerId),
        // Compare-and-set prevents cancellation from overwriting a concurrent start.
        eq(bookings.status, current.status),
      ),
    )

    .returning();

  if (!rows[0])
    throw new ApiError(409, "Booking changed. Refresh and try again");
  return rows[0];
};
// ========================================
// GET CUSTOMER BOOKING REVIEW
// ========================================

export const getCustomerBookingReview = async (
  bookingId: string,
  customerId: string,
) => {
  uuidInput(bookingId, "booking ID");
  if (!bookingId || !customerId) {
    return null;
  }

  const rows = await db
    .select({
      id: reviews.id,

      bookingId: reviews.bookingId,

      providerId: reviews.providerId,

      rating: reviews.rating,

      comment: reviews.comment,

      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .where(
      and(
        eq(reviews.bookingId, bookingId),

        eq(reviews.customerId, customerId),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
};

// ========================================
// CREATE CUSTOMER BOOKING REVIEW
// ========================================

type CreateBookingReviewInput = {
  bookingId: string;
  customerId: string;
  rating: number;
  comment?: string | null;
};

export const createCustomerBookingReview = async (
  input: CreateBookingReviewInput,
) => {
  const { bookingId, customerId, rating, comment } = input;

  if (!bookingId || !customerId) {
    throw new Error("Booking not found");
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating must be between 1 and 5");
  }

  uuidInput(bookingId, "booking ID");
  const cleanComment =
    textInput(comment, "Review comment", 1000, false) || null;

  if (cleanComment && cleanComment.length > 1000) {
    throw new Error("Review comment is too long");
  }

  // =====================================
  // VERIFY BOOKING OWNERSHIP + STATUS
  // =====================================

  const bookingRows = await db
    .select({
      id: bookings.id,

      providerId: bookings.providerId,

      status: bookings.status,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.id, bookingId),

        eq(bookings.customerId, customerId),
      ),
    )
    .limit(1);

  const booking = bookingRows[0];

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (booking.status !== "completed") {
    throw new Error("Only completed bookings can be reviewed");
  }

  // =====================================
  // PREVENT DUPLICATE REVIEW
  // =====================================

  const existing = await db
    .select({
      id: reviews.id,
    })
    .from(reviews)
    .where(eq(reviews.bookingId, bookingId))
    .limit(1);

  if (existing.length > 0) {
    throw new Error("This booking has already been reviewed");
  }

  // =====================================
  // CREATE REVIEW
  // =====================================

  try {
    const rows = await db
      .insert(reviews)
      .values({
        bookingId,

        // مصدره Clerk server-side
        customerId,

        // لا نأخذه من العميل
        providerId: booking.providerId,

        rating,

        comment: cleanComment,
      })
      .returning();

    return rows[0];
  } catch (error) {
    // reviews_booking_unique
    if (["23505", "23P01"].includes(getPostgresErrorCode(error) ?? "")) {
      throw new Error("This booking has already been reviewed");
    }

    throw error;
  }
};
// ========================================
// GET PROVIDER REVIEW SUMMARY
// ========================================

export const getProviderReviewSummary = async (providerId: string) => {
  uuidInput(providerId, "provider ID");
  if (!providerId) {
    return {
      averageRating: 0,

      reviewCount: 0,
    };
  }

  const rows = await db
    .select({
      rating: reviews.rating,
    })
    .from(reviews)
    .where(eq(reviews.providerId, providerId));

  const reviewCount = rows.length;

  if (reviewCount === 0) {
    return {
      averageRating: 0,

      reviewCount: 0,
    };
  }

  const total = rows.reduce((sum, item) => sum + item.rating, 0);

  const averageRating = Math.round((total / reviewCount) * 10) / 10;

  return {
    averageRating,
    reviewCount,
  };
};
