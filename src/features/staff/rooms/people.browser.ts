import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import { match } from "../../../params/id.ts";
import { send } from "../../actions/actions.browser.ts";
import type { StaffJob, Tick } from "../jobs.ts";

export { default as Team } from "../Team.svelte";
export { default as TeamPerson } from "../TeamPerson.svelte";

/** Someone on staff now or before, as the list shows them. */
export interface TeamRow {
  id: string; name: string; own: boolean; job: StaffJob; firstWeek: boolean; paused: boolean;
  /** Has a code app, without which no staff page opens for them. */
  setUp: boolean;
  /** When they left staff. */
  left: string | null;
}
export interface TeamView {
  /** The person looking may make a Lead. */
  makesLeads: boolean;
  people: TeamRow[];
}

/** Where someone's page opens. A preview's made-up ids are not of the shape the address takes, so those have none. */
export const personAddress = (id: string) => match(id) ? "/staff/people/" + id : undefined;

/** The jobs someone can be given, in the order they are offered. Nobody makes an Owner. */
export const ADDED_JOBS = ["checker", "help", "money", "read_only", "lead"] as const satisfies StaffJob[];

export const OFF_REASONS = ["left", "changed", "let_go", "other"] as const;
export type OffReason = (typeof OFF_REASONS)[number];
export const WHY_LONGEST = 300;

export interface PersonView extends TeamRow {
  /** What the page shows. A press sends it back, and is refused once someone changed it. */
  version: string;
  /** Why the person looking can change nothing here, or null when they can. */
  shut: "own" | "owner" | "lead" | null;
  makesLeads: boolean;
  /** Null for someone with a role from before the staff pages who hasn't set up yet. */
  since: string | null;
  pausedAt: string | null;
  off: { by: string | null; why: string | null } | null;
  /** They said they lost their phone. */
  asked: boolean;
  lastHere: string | null;
  now: number;
  /** One for each thing that can be ticked. `inJob` is there already, with nothing to tick. */
  ticks: { room: Tick; state: "inJob" | "on" | "off"; by: string | null; at: string | null }[];
}

/** What a press about the team came to: the room as it is now, or why nothing changed. */
export async function pressTeam<T>(address: string, method: "POST" | "PUT", id: string, body: object, says: { limited: string; nogo: string; changed: string }): Promise<{ now: T } | { says: string }> {
  try {
    const response = await send("/api/staff/people" + address, { method, id, body },
      ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    if (response.ok) return { now: await response.json() as T };
    if (response.status === 409) return { says: (await response.json() as { says?: string }).says ?? says.changed };
    return { says: response.status === 429 ? says.limited : response.status === 404 ? says.changed : says.nogo };
  } catch { return { says: says.nogo }; }
}
