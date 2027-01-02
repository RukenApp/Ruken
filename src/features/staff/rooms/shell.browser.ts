import type { Room, StaffJob } from "../jobs.ts";

export { roomAt } from "../room-at.ts";

/** The frame round every staff page: who this is, and the rooms they may open. The server leaves every other room out. */
export interface Shell {
  name: string;
  photo: string | null;
  job: StaffJob;
  firstWeek: boolean;
  /** Something is ticked for them, so their job's own line doesn't say all they can do. */
  ticked: boolean;
  rooms: { id: Room; href: string }[];
  /** The Owner's child safety cases with no report yet, and since when the oldest has waited. Its room is then the first. */
  unreported: { count: number; since: string; now: number } | null;
}
