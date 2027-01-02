import { fetchWithin, WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import { match } from "../../../params/id.ts";
import { send } from "../send.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { StaffJob, Tick } from "../jobs.ts";
import type { CodeProblem } from "./asks.browser.ts";

/** Someone on staff now or before, as the list shows them. */
export interface TeamRow {
  id: string;
  name: string;
  photo: string | null;
  own: boolean;
  job: StaffJob;
  firstWeek: boolean;
  paused: boolean;
  /** Has a code app, without which no staff page opens for them. */
  setUp: boolean;
  /** They said they lost their phone. */
  asked: boolean;
  /** When they left staff. */
  left: string | null;
}
export interface TeamView {
  /** How many calls of someone in their first week wait to be looked over by the person looking, by their id. */
  calls: Record<string, number>;
  /** The person looking may make a Lead. */
  makesLeads: boolean;
  people: TeamRow[];
}

/** Where someone's page opens. A preview's made-up ids are not of the shape the address takes, so those have none. */
export const personAddress = (id: string) => (match(id) ? "/staff/people/" + id : undefined);

/** The jobs someone can be given, in the order they are offered. Nobody makes an Owner. */
export const ADDED_JOBS = ["checker", "help", "money", "read_only", "lead"] as const satisfies StaffJob[];

export const OFF_REASONS = ["left", "changed", "let_go", "other"] as const;
export type OffReason = (typeof OFF_REASONS)[number];
export const WHY_LONGEST = 300;

export interface PersonView extends Omit<TeamRow, "photo"> {
  /** What the page shows. A press sends it back, and is refused once someone changed it. */
  version: string;
  /** Why the person looking can change nothing here, or null when they can. */
  shut: "own" | "owner" | "lead" | null;
  makesLeads: boolean;
  /** There is a provider, so the Money tick lets them start a payday and say yes to one. Without one it is about refunds alone. */
  pays?: true;
  /** Null for someone with a role from before the staff pages who hasn't set up yet. */
  since: string | null;
  pausedAt: string | null;
  off: { by: string | null; why: string | null } | null;
  lastHere: string | null;
  now: number;
  /** One for each thing that can be ticked. `inJob` is there already, with nothing to tick. */
  ticks: { room: Tick; state: "inJob" | "on" | "off"; by: string | null; at: string | null }[];
}

/**
 * What a press about the team came to: the room as it is now, or why nothing changed. A press refused because the page was
 * old has both. When no answer came back, or the server broke, it may have been kept, so nobody is told that nothing changed: then it is `late`.
 */
export async function pressTeam<T extends object>(
  address: string,
  method: "POST" | "PUT",
  id: string,
  body: object,
  { shell: says, failed }: StaffWords,
  wait = WAIT_BUDGET_MS,
): Promise<
  { now: T; says?: string } | { now?: undefined; says: string; gone?: boolean; late?: boolean; code?: CodeProblem }
> {
  try {
    const response = await send("/api/staff/" + address, { method, id, body }, fetchWithin(wait));
    if (response.ok) return { now: (await response.json()) as T };
    if (response.status === 409) {
      type No = { says?: string; now?: T; code?: CodeProblem };
      const { says: why = says.changed, now, code } = (await response.json()) as No;
      // The box for the numbers says why they didn't count.
      if (code) return { says: "", code };
      return now ? { now, says: why } : { says: why };
    }
    // Out of this person's reach since the page was read. Only the page itself says what is there now.
    if (response.status === 404) return { says: says.changed, gone: true };
    return response.status >= 500
      ? { says: failed, late: true }
      : { says: response.status === 429 ? says.limited : says.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
