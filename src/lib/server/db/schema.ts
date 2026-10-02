/** Server-only persistence and business operations. Never import into a client component. */
// SQL migrations also maintain triggers and interval exclusion constraints.
import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  bigint,
  uniqueIndex,
  index,
  check,
  time,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
export const groceryItems = pgTable("grocery_items", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  quantity: integer("quantity").notNull().default(1),
  purchased: boolean("purchased").notNull().default(false),
  priority: text("priority").notNull().default("medium"),
  updated_at: bigint("updated_at", { mode: "number" }).notNull(),
});

/** A one-way fingerprint prevents stale sessions from recreating removed personal data. */
export const accountDeletions = pgTable(
  "account_deletions",
  {
    userKey: text("user_key").primaryKey(),
    anonymousId: text("anonymous_id").notNull(),
    status: text("status").notNull().default("prepared"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => ({
    keyCheck: check(
      "account_deletions_user_key_check",
      sql`length(${table.userKey})=64`,
    ),
    statusCheck: check(
      "account_deletions_status_check",
      sql`${table.status} IN ('prepared','complete')`,
    ),
  }),
);

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey(),

  // Keep legacy name as a compatibility fallback during localization rollout.
  name: text("name").notNull(),
  nameEn: text("name_en").notNull().default(""),
  nameAr: text("name_ar").notNull().default(""),
  descriptionEn: text("description_en"),
  descriptionAr: text("description_ar"),

  slug: text("slug").notNull().unique(),

  description: text("description"),

  icon: text("icon"),

  sortOrder: integer("sort_order").notNull().default(0),

  isActive: boolean("is_active").notNull().default(true),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});
export const services = pgTable("services", {
  id: uuid("id").primaryKey(),

  categoryId: uuid("category_id")
    .notNull()
    .references(() => categories.id, {
      onDelete: "cascade",
    }),

  // Keep legacy name as a compatibility fallback during localization rollout.
  name: text("name").notNull(),
  nameEn: text("name_en").notNull().default(""),
  nameAr: text("name_ar").notNull().default(""),
  descriptionEn: text("description_en"),
  descriptionAr: text("description_ar"),

  slug: text("slug").notNull().unique(),

  description: text("description"),

  icon: text("icon"),

  sortOrder: integer("sort_order").notNull().default(0),

  isActive: boolean("is_active").notNull().default(true),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});

// ===============================
// SERVICE PROVIDERS
// ===============================

export const serviceProviders = pgTable("service_providers", {
  id: uuid("id").defaultRandom().primaryKey(),

  // Clerk user id
  // نخليه nullable حاليًا حتى نقدر نضيف Providers تجريبيين
  clerkUserId: text("clerk_user_id").unique(),

  fullName: text("full_name").notNull(),

  phone: text("phone"),

  email: text("email"),

  profileImage: text("profile_image"),

  bio: text("bio"),

  city: text("city"),

  experienceYears: integer("experience_years").notNull().default(0),

  isVerified: boolean("is_verified").notNull().default(false),

  isActive: boolean("is_active").notNull().default(true),

  approvalStatus: text("approval_status").notNull().default("draft"),

  rejectionReason: text("rejection_reason"),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});

// ===============================
// PROVIDER SERVICES
// ===============================

export const providerServices = pgTable(
  "provider_services",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    providerId: uuid("provider_id")
      .notNull()
      .references(() => serviceProviders.id, {
        onDelete: "cascade",
      }),

    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, {
        onDelete: "cascade",
      }),

    // السعر بالأغورات
    // 8000 = 80.00 ₪
    priceAgorot: integer("price_agorot").notNull().default(0),

    isAvailable: boolean("is_available").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    priceCheck: check(
      "provider_services_price_check",
      sql`${table.priceAgorot} >= 0`,
    ),
    providerServiceUnique: uniqueIndex(
      "provider_services_provider_service_unique",
    ).on(table.providerId, table.serviceId),
  }),
);

export const providerAvailability = pgTable(
  "provider_availability",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    providerId: uuid("provider_id")
      .notNull()
      .references(() => serviceProviders.id, {
        onDelete: "cascade",
      }),

    // 0 = Sunday
    // 1 = Monday
    // ...
    // 6 = Saturday
    dayOfWeek: integer("day_of_week").notNull(),

    startTime: time("start_time"),

    endTime: time("end_time"),

    isAvailable: boolean("is_available").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },

  (table) => ({
    dayCheck: check(
      "provider_availability_day_check",
      sql`${table.dayOfWeek} BETWEEN 0 AND 6`,
    ),
    hoursCheck: check(
      "provider_availability_hours_check",
      sql`NOT ${table.isAvailable} OR (${table.startTime} IS NOT NULL AND ${table.endTime} IS NOT NULL AND ${table.startTime} < ${table.endTime})`,
    ),
    providerDayUnique: uniqueIndex(
      "provider_availability_provider_day_unique",
    ).on(table.providerId, table.dayOfWeek),
  }),
);

// Bookings table
// ===============================
// BOOKINGS
// ===============================

export const bookings = pgTable(
  "bookings",

  {
    id: uuid("id").defaultRandom().primaryKey(),

    // Clerk user id للعميل
    customerId: text("customer_id").notNull(),
    revision: integer("revision").notNull().default(0),

    providerId: uuid("provider_id")
      .notNull()
      .references(() => serviceProviders.id, {
        onDelete: "cascade",
      }),

    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, {
        onDelete: "cascade",
      }),

    // السعر وقت الحجز
    // يبقى محفوظ حتى لو تغير سعر الخدمة لاحقًا
    priceAgorot: integer("price_agorot").notNull(),

    bookingDate: text("booking_date").notNull(),

    startTime: time("start_time").notNull(),

    address: text("address").notNull(),
    contactPhone: text("contact_phone"),

    notes: text("notes"),

    status: text("status").notNull().default("pending"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },

  // ========================================
  // INDEXES
  // ========================================

  (table) => ({
    statusCheck: check(
      "bookings_status_check",
      sql`${table.status} IN ('pending', 'confirmed', 'on_the_way', 'in_progress', 'completed', 'cancelled')`,
    ),
    priceCheck: check("bookings_price_check", sql`${table.priceAgorot} >= 0`),
    customerCreated: index("bookings_customer_created_idx").on(
      table.customerId,
      table.createdAt.desc(),
    ),
    providerCreated: index("bookings_provider_created_idx").on(
      table.providerId,
      table.createdAt.desc(),
    ),
    // Interval exclusion is maintained in SQL migration 0005.
    providerTimeUnique: uniqueIndex("bookings_provider_date_time_active_unique")
      .on(table.providerId, table.bookingDate, table.startTime)
      .where(sql`${table.status} <> 'cancelled'`),
  }),
);

// =====================================
// reviews
// =====================================
/** Vehicle phases are separate from the one-hour pickup reservation. SQL maintains audit triggers. */
export const vehicleJobs = pgTable(
  "vehicle_jobs",
  {
    bookingId: uuid("booking_id")
      .primaryKey()
      .references(() => bookings.id, { onDelete: "cascade" }),
    makeModel: text("make_model").notNull(),
    plate: text("plate").notNull(),
    problem: text("problem").notNull(),
    returnAddress: text("return_address").notNull(),
    status: text("status").notNull().default("awaiting_pickup"),
    version: integer("version").notNull().default(0),
    quoteAgorot: integer("quote_agorot"),
    quoteNote: text("quote_note"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    declinedAt: timestamp("declined_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    statusCheck: check(
      "vehicle_jobs_status_check",
      sql`${table.status} IN ('awaiting_pickup','picked_up','diagnosing','quote_pending','quote_declined','repairing','returning','delivered')`,
    ),
    versionCheck: check(
      "vehicle_jobs_version_check",
      sql`${table.version} >= 0`,
    ),
    quoteCheck: check(
      "vehicle_jobs_quote_agorot_check",
      sql`${table.quoteAgorot} >= 0 AND ${table.quoteAgorot} <= 100000000`,
    ),
    consentCheck: check(
      "vehicle_jobs_consent_check",
      sql`(${table.status} <> 'repairing' OR (${table.approvedAt} IS NOT NULL AND ${table.quoteAgorot} IS NOT NULL)) AND (${table.status} NOT IN ('returning','delivered') OR ${table.approvedAt} IS NOT NULL OR ${table.declinedAt} IS NOT NULL)`,
    ),
    decisionCheck: check(
      "vehicle_jobs_check",
      sql`${table.approvedAt} IS NULL OR ${table.declinedAt} IS NULL`,
    ),
  }),
);
export const vehicleEvents = pgTable(
  "vehicle_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => vehicleJobs.bookingId, { onDelete: "cascade" }),
    status: text("status").notNull(),
    version: integer("version").notNull(),
    quoteAgorot: integer("quote_agorot"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    declinedAt: timestamp("declined_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    bookingCreated: index("vehicle_events_booking_idx").on(
      table.bookingId,
      table.createdAt,
    ),
  }),
);

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, {
        onDelete: "cascade",
      }),

    // Clerk customer id
    customerId: text("customer_id").notNull(),

    providerId: uuid("provider_id")
      .notNull()
      .references(() => serviceProviders.id, {
        onDelete: "cascade",
      }),

    rating: integer("rating").notNull(),

    comment: text("comment"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },

  (table) => ({
    ratingCheck: check(
      "reviews_rating_check",
      sql`${table.rating} BETWEEN 1 AND 5`,
    ),
    providerIndex: index("reviews_provider_idx").on(table.providerId),
    bookingReviewUnique: uniqueIndex("reviews_booking_unique").on(
      table.bookingId,
    ),
  }),
);

/** Lifecycle audit: the DB trigger commits events alongside booking updates. */
export const bookingEvents = pgTable(
  "booking_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    previousStatus: text("previous_status"),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    bookingCreated: index("booking_events_booking_created_idx").on(
      table.bookingId,
      table.createdAt,
    ),
  }),
);

/** Retain existing category translation records from migration 0002. */
export const categoryTranslations = pgTable(
  "category_translations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    localeUnique: uniqueIndex(
      "category_translations_category_locale_unique",
    ).on(table.categoryId, table.locale),
  }),
);

/** Retain existing service translation records from migration 0002. */
export const serviceTranslations = pgTable(
  "service_translations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    localeUnique: uniqueIndex("service_translations_service_locale_unique").on(
      table.serviceId,
      table.locale,
    ),
  }),
);

/** Inbox entries are generated atomically by the booking lifecycle trigger. */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    bookingId: uuid("booking_id").references(() => bookings.id, {
      onDelete: "cascade",
    }),
    status: text("status").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userCreated: index("notifications_user_created_idx").on(
      table.userId,
      table.createdAt.desc(),
    ),
  }),
);

/** Persist customer support conversations and an administrator's resolution. */
export const supportRequests = pgTable(
  "support_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: text("customer_id").notNull(),
    bookingId: uuid("booking_id").references(() => bookings.id, {
      onDelete: "set null",
    }),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    resolution: text("resolution"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    customerCreated: index("support_customer_created_idx").on(
      table.customerId,
      table.createdAt.desc(),
    ),
    statusCreated: index("support_status_created_idx").on(
      table.status,
      table.createdAt.desc(),
    ),
    statusCheck: check(
      "support_requests_status_check",
      sql`${table.status} IN ('open', 'resolved')`,
    ),
  }),
);
