import type { ProviderBookingAction } from "@/domain/booking-status";
/** One next action; vehicle repairs use their separate consent workflow. */
export function nextProviderAction(
  status: string,
  vehicle: boolean,
): ProviderBookingAction | null {
  if (status === "pending") return "accept";
  if (status === "confirmed") return "on_the_way";
  if (status === "on_the_way") return "start";
  if (status === "in_progress" && !vehicle) return "complete";
  return null;
}
export type ProviderJob = {
  booking: {
    id: string;
    bookingDate: string;
    startTime: string;
    address: string;
    contactPhone?: string | null;
    notes: string | null;
    status: string;
    priceAgorot: number;
  };
  service: { name: string; slug: string };
};
/** Sort actual appointments, without presenting service totals as withdrawable money. */
export function groupProviderJobs(jobs: ProviderJob[]) {
  const ordered = [...jobs].sort((a, b) =>
    `${a.booking.bookingDate} ${a.booking.startTime}`.localeCompare(
      `${b.booking.bookingDate} ${b.booking.startTime}`,
    ),
  );
  return {
    active: ordered.filter((j) =>
      ["confirmed", "on_the_way", "in_progress"].includes(j.booking.status),
    ),
    incoming: ordered.filter((j) => j.booking.status === "pending"),
    history: ordered
      .filter((j) => ["completed", "cancelled"].includes(j.booking.status))
      .reverse(),
  };
}
