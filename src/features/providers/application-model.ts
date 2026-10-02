/** Types and schedule defaults shared by provider onboarding components. */
export type ProviderApplication = {
  id: string;
  clerkUserId: string | null;

  fullName: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  bio: string | null;

  experienceYears: number;

  approvalStatus: "draft" | "pending" | "approved" | "rejected";

  rejectionReason: string | null;
};

export type AvailableService = {
  serviceId: string;
  serviceName: string;
  serviceSlug: string;

  serviceIcon: string | null;

  serviceDescription: string | null;

  categoryId: string;
  categoryName: string;
  categorySlug: string;
};

export type SelectedServiceMap = {
  [serviceId: string]: {
    selected: boolean;
    price: string;
  };
};

export type WorkingDay = {
  dayOfWeek: number;
  isAvailable: boolean;
  startTime: string;
  endTime: string;
};

// ========================================
// WEEK DAYS
// 0 = Sunday
// 6 = Saturday
// ========================================

export const WEEK_DAYS = [
  { dayOfWeek: 0 },
  { dayOfWeek: 1 },
  { dayOfWeek: 2 },
  { dayOfWeek: 3 },
  { dayOfWeek: 4 },
  { dayOfWeek: 5 },
  { dayOfWeek: 6 },
];

export const createDefaultSchedule = (): WorkingDay[] =>
  WEEK_DAYS.map((day) => ({
    ...day,
    isAvailable: false,
    startTime: "09:00",
    endTime: "17:00",
  }));
