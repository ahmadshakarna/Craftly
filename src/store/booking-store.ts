import { reportError } from "@/lib/monitoring";
// Invalidate in-flight responses when a newer request or route/session reset takes ownership.
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { create } from "zustand";
let requestVersion = 0;

export type CustomerBooking = {
  booking: {
    id: string;
    customerId: string;

    providerId: string;
    serviceId: string;

    priceAgorot: number;

    bookingDate: string;
    startTime: string;

    address: string;
    contactPhone?: string | null;
    notes: string | null;

    status: string;

    createdAt: string;
    updatedAt?: string;
    revision?: number;
  };

  service: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
    icon: string | null;
  };

  category: {
    id: string;
    name: string;
    slug: string;
  };

  provider: {
    id: string;
    fullName: string;
    phone?: string | null;
    city: string | null;
    isVerified: boolean;
  };
};

type BookingStore = {
  bookings: CustomerBooking[];

  isLoading: boolean;
  error: string | null;

  loadBookings: (token: string) => Promise<void>;

  clearBookings: () => void;
};

export const useBookingStore = create<BookingStore>((set) => ({
  bookings: [],

  isLoading: false,
  error: null,

  // ========================================
  // LOAD MY BOOKINGS
  // ========================================

  loadBookings: async (token) => {
    const version = ++requestVersion;
    set({
      isLoading: true,
      error: null,
    });

    try {
      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch("/api/bookings", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (version !== requestVersion) return;

      if (!response.ok) {
        throw new Error(data.error || "Failed to load bookings");
      }

      set({
        bookings: Array.isArray(data.bookings) ? data.bookings : [],
      });
    } catch (error) {
      if (version !== requestVersion) return;
      reportError(error, "LOAD BOOKINGS ERROR:");

      set({
        bookings: [],

        error:
          error instanceof Error ? error.message : "Failed to load bookings",
      });
    } finally {
      if (version === requestVersion) {
        set({
          isLoading: false,
        });
      }
    }
  },

  clearBookings: () => {
    ++requestVersion;
    set({
      isLoading: false,
      bookings: [],
      error: null,
    });
  },
}));
