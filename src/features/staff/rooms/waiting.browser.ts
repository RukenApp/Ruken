import { waitOrLeave } from "../../../lib/machines/budget.ts";
import type { Room } from "../jobs.ts";

/** How many things wait in each room for this person. A room with nothing in it is left out, but for child safety, and so is one that can't be counted. */
export type RoomCounts = Partial<Record<Room, number>>;

/** Said by a press that changed what waits, and by a page that opened, so the list of rooms beside the page counts again. */
export const PRESSED = "ruken:staff-pressed";
export const pressed = () => window.dispatchEvent(new Event(PRESSED));

/** The counts as they are now, or null when they can't be read. The ones on the page then stay. */
export async function readCounts(leaving: AbortSignal): Promise<RoomCounts | null> {
  try {
    const response = await fetch("/api/staff/rooms", { signal: waitOrLeave(leaving) });
    return response.ok ? ((await response.json()) as RoomCounts) : null;
  } catch {
    return null;
  }
}
