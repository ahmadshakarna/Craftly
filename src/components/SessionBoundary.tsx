import { useAuth } from "@clerk/expo";
import { useEffect } from "react";
import { useBookingStore } from "@/store/booking-store";
import { useBookingDetailsStore } from "@/store/booking-details-store";

/** Clear private cached data on account changes, including sign-out on a shared device. */
export function SessionBoundary() {
  const { userId } = useAuth();
  useEffect(() => {
    useBookingStore.getState().clearBookings();
    useBookingDetailsStore.getState().clearBooking();
  }, [userId]);
  return null;
}
