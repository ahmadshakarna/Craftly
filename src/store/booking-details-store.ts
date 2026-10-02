import { reportError } from "@/lib/monitoring";
// Invalidate in-flight responses when a newer request or route/session reset takes ownership.
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { CustomerBooking } from "./booking-store";

import { create } from "zustand";
let requestVersion = 0;

type BookingDetailsStore = {
  booking: CustomerBooking | null;

  isLoading: boolean;

  isCancelling: boolean;

  error: string | null;

  loadBooking: (bookingId: string, token: string) => Promise<void>;

  cancelBooking: (bookingId: string, token: string) => Promise<boolean>;

  clearBooking: () => void;
};

export const useBookingDetailsStore = create<BookingDetailsStore>((set) => ({
  booking: null,

  isLoading: false,

  isCancelling: false,

  error: null,

  // ========================================
  // LOAD BOOKING DETAILS
  // ========================================

  loadBooking: async (bookingId, token) => {
    const version = ++requestVersion;
    set({
      isLoading: true,

      error: null,
    });

    try {
      if (!bookingId || !token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch(`/api/bookings/${bookingId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (version !== requestVersion) return;

      if (!response.ok) {
        throw new Error(data.error || "Failed to load booking");
      }

      set({
        booking: data.booking,
      });
    } catch (error) {
      if (version !== requestVersion) return;
      reportError(error, "LOAD BOOKING DETAILS ERROR:");

      set({
        booking: null,

        error:
          error instanceof Error ? error.message : "Failed to load booking",
      });
    } finally {
      if (version === requestVersion) {
        set({
          isLoading: false,
        });
      }
    }
  },

  // ========================================
  // CANCEL BOOKING
  // ========================================

  cancelBooking: async (bookingId, token) => {
    const version = ++requestVersion;
    set({
      isCancelling: true,

      error: null,
    });

    try {
      if (!bookingId || !token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",

        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          action: "cancel",
        }),
      });

      const data = await response.json();
      if (version !== requestVersion) return false;

      if (!response.ok) {
        throw new Error(data.error || "Failed to cancel booking");
      }

      set((state) => ({
        booking: state.booking
          ? {
              ...state.booking,

              booking: {
                ...state.booking.booking,

                status: "cancelled",
              },
            }
          : null,
      }));

      return true;
    } catch (error) {
      if (version !== requestVersion) return false;
      reportError(error, "CANCEL BOOKING ERROR:");

      set({
        error:
          error instanceof Error ? error.message : "Failed to cancel booking",
      });

      return false;
    } finally {
      if (version === requestVersion) {
        set({
          isCancelling: false,
        });
      }
    }
  },

  clearBooking: () => {
    ++requestVersion;
    set({
      isLoading: false,
      isCancelling: false,
      booking: null,

      error: null,
    });
  },
}));
