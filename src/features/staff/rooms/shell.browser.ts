import type { Room, StaffJob } from "../jobs.ts";

export { default as StaffShell } from "../StaffShell.svelte";
export { default as RoomsButton } from "../RoomsButton.svelte";
export { default as Desk } from "../Desk.svelte";
export { roomAt } from "../room-at.ts";

/** The frame round every staff page: who this is, and the rooms they may open. The server leaves every other room out. */
export interface Shell {
  name: string;
  job: StaffJob;
  firstWeek: boolean;
  rooms: { id: Room; href: string }[];
}
