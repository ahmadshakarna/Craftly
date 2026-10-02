export type BookingStatus =
  | "pending"
  | "confirmed"
  | "on_the_way"
  | "in_progress"
  | "completed"
  | "cancelled";
export type ProviderBookingAction =
  "accept" | "reject" | "on_the_way" | "start" | "complete";

/** Central state machine: terminal bookings cannot be reopened through a provider action. */
const transitions: Record<
  ProviderBookingAction,
  { from: BookingStatus; to: BookingStatus; error: string }
> = {
  accept: {
    from: "pending",
    to: "confirmed",
    error: "Only pending bookings can be accepted",
  },
  reject: {
    from: "pending",
    to: "cancelled",
    error: "Only pending bookings can be rejected",
  },
  on_the_way: {
    from: "confirmed",
    to: "on_the_way",
    error: "Booking must be confirmed first",
  },
  start: {
    from: "on_the_way",
    to: "in_progress",
    error: "Provider must be on the way first",
  },
  complete: {
    from: "in_progress",
    to: "completed",
    error: "Job must be in progress first",
  },
};

/** Validate unknown runtime actions before looking up a transition. */
export function nextBookingStatus(
  status: string,
  action: string,
): BookingStatus {
  if (!Object.prototype.hasOwnProperty.call(transitions, action))
    throw new Error("Invalid booking action");
  const transition = transitions[action as ProviderBookingAction];
  if (status !== transition.from) throw new Error(transition.error);
  return transition.to;
}

/** Customer cancellation stops once travel to the customer has started. */
export function canCancelBooking(status: string): boolean {
  return status === "pending" || status === "confirmed";
}
