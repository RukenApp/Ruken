import type { StaffJob } from "../../../../src/features/staff/jobs.ts";
import { MemoryFileStore } from "../../../support/memory-file-store.ts";
import type { TestDatabase } from "../../accounts/database.ts";

type Db = TestDatabase["prisma"];
/** Where a press finds the files of what it is about. */
export const files = new MemoryFileStore();
/** One press, ready to be made. `stale` is a body the server must refuse because what it is about has moved on. */
export type Made = {
  params: Record<string, string>;
  body: object;
  stale?: object;
  subject?: { kind: string; id: string };
  why?: string;
  detail?: object;
  /** The AI's call the line is about. */
  aiCallId?: string;
};
/**
 * How to make one line of the manifest. tests/features/staff/presses.pg.ts makes it, and checks what is written when it
 * works, when it is refused and when its line cannot be kept. Each unit keeps its own in `<unit>.drives.ts`.
 * `whose` says who wrote or made what the press is about, who reported it, and who made the game a post is on. `own` names which
 * of them there is, so the press is made on the presser's own case too, which someone else has to decide.
 * `same` marks one that finds its own work done when it is sent again, and says so.
 * `again` marks a press that is a new one each time it is sent, and `alone` one whose line is all it writes. `room` is the
 * line's room when the address does not say it, and `limit` what the press counts against when that is not every decision's.
 * `later` marks one whose line is kept when somebody outside has answered. Without its line it stays started, which its own test holds.
 * `hides` is what it throws instead of why its line couldn't be kept, when that could name something nobody may read.
 * `also` has the actions of the lines it writes before its own.
 * `status` is what it answers when that is not 200. `by` is the job that presses, when the last one with the power has nothing to press.
 */
export type Whose = { writer?: string; reporter?: string; maker?: string };
export type Drive = {
  press: string;
  action: string;
  own?: (keyof Whose)[];
  hides?: string;
  again?: true;
  same?: true;
  alone?: true;
  later?: true;
  room?: string;
  limit?: string;
  also?: string[];
  status?: number;
  by?: StaffJob;
  make: (db: Db, whose: Whose) => Promise<Made>;
};
