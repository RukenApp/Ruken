import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { StaffJob, Tick } from "../jobs.ts";
import type { AskRow } from "./asks.browser.ts";
import type { InvitesView } from "./invites.browser.ts";

/** Someone at work, and what a press about them sends back. */
export interface Worker {
  id: string;
  name: string;
  job: StaffJob;
  ticks: Tick[];
  version: string;
}
export interface Away {
  from: string;
  until: string;
  cover: { id: string; name: string } | null;
}
/** How one outside service is, and never its key. `free` and `own` are set up: on a free plan, or with a bill nobody reads here. */
/** `counted`: Ruken counts what it costs itself, call by call. */
export type ServiceUse = "free" | "own" | "counted" | "notUsed";
export interface OwnerView {
  now: number;
  /** The Chicago day it is, as 2026-12-22. */
  today: string;
  /** What only the Owner can answer now. */
  asks: AskRow[];
  /** Who lost their phone and has nobody else to reset their code app. */
  lost: { id: string; name: string }[];
  /** Everyone else at work. */
  people: Worker[];
  /** Who looked at personal details in the last hour, and how often. */
  looks: Looks[];
  /** The month's AI, in cents. */
  ai: { spent: number; limit: number };
  away: Away | null;
  invites: InvitesView;
  services: { name: keyof StaffWords["owner"]["services"]["names"]; use: ServiceUse }[];
}
export interface Looks {
  id: string;
  name: string | null;
  n: number;
}
