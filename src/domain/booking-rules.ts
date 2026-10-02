import { MARKET } from "../config/market";

/** Reject normalized impossible dates such as February 30, not just malformed strings. */
export function isValidBookingDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Work in market wall-clock time; a device/server's timezone must not change availability. */
export function marketClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MARKET.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

/** Parse only canonical HH:mm input; database time values are sliced at the call site. */
export function timeToMinutes(value: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    throw new Error("Invalid booking time");
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

/** Use the same one-hour slot policy in the app and API, including the closing boundary. */
export function buildTimeSlots(startTime: string, endTime: string): string[] {
  const start = timeToMinutes(startTime.slice(0, 5));
  const end = timeToMinutes(endTime.slice(0, 5));
  const slots: string[] = [];
  for (
    let minute = start;
    minute + MARKET.bookingDurationMinutes <= end;
    minute += MARKET.bookingDurationMinutes
  ) {
    slots.push(
      `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`,
    );
  }
  return slots;
}

/** A slot beginning this minute is already too late to reserve. */
export function isFutureSlot(
  date: string,
  time: string,
  now = new Date(),
): boolean {
  if (!isValidBookingDate(date)) return false;
  try {
    timeToMinutes(time);
  } catch {
    return false;
  }
  const clock = marketClock(now);
  return date > clock.date || (date === clock.date && time > clock.time);
}

/** A working-hours edit can shift the grid; compare intervals rather than only equal starts. */
export function slotsOverlap(first: string, second: string): boolean {
  return (
    Math.abs(
      timeToMinutes(first.slice(0, 5)) - timeToMinutes(second.slice(0, 5)),
    ) < MARKET.bookingDurationMinutes
  );
}
