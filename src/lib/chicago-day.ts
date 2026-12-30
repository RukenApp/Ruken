import { Temporal } from "@js-temporal/polyfill";
import { CALENDAR_ZONE } from "./clock.ts";

// Beside clock.ts, which stays as V1 has it.
/** When a Chicago calendar day (`YYYY-MM-DD`) starts, or null when there is no such day. */
export function chicagoStartOf(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  try {
    return new Date(Temporal.PlainDate.from(day).toZonedDateTime(CALENDAR_ZONE).epochMilliseconds);
  } catch {
    return null;
  }
}
