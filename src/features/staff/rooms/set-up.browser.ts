import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickCreatorDeskWords } from "../../../lib/words/creatordesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { SwitchAsk } from "./asks.browser.ts";

export { default as SetUp } from "../SetUp.svelte";

/** Each thing Is everything working asks after. */
export const SERVICES = ["site", "database", "decisions", "writer", "pictures", "links", "looks"] as const;
/**
 * How one is. `rules` works by rules of Ruken's own, with nobody outside asked, `practice` is the preview's made-up answers, and
 * `unchecked` is no service for pictures or for new posts, so they show with nobody asked. `stopped` is one of the AI's that stopped
 * itself, and `free` is new posts with only the free checker left to look at them.
 */
export type ServiceState = "working" | "down" | "resting" | "unchecked" | "rules" | "practice" | "stopped" | "free";
export interface UpView {
  checkedAt: number;
  services: Record<(typeof SERVICES)[number], ServiceState>;
}

/** Why something is turned off. `other` is typed. */
export const OFF_CODES = ["flood", "broken", "other"] as const;
/** The words of every switch. Those of payouts are with the money rooms' own. */
export const switchWords = ({ setUp, locale }: StaffWords, { payouts }: MoneyDeskWords) => ({
  ...setUp.switches,
  payouts,
  live_streams: pickCreatorDeskWords(locale).switches.live_streams,
});
export type SwitchKey = keyof ReturnType<typeof switchWords>;
export interface SwitchRow {
  name: SwitchKey;
  /** Who turned it off, when and why, or null while it is on. */ off: {
    at: string;
    by: string | null;
    why: string;
  } | null;
}
type LookWords = StaffWords["setUp"]["looks"];
export type LookKey = keyof LookWords["switches"];
/** One of the switches for new posts. `last` is who pressed it last, or that it went off by itself, and `waits` what has to be there before it can go on. */
export interface LookSwitchRow {
  name: LookKey;
  on: boolean;
  last: { at: string; by: string | null; why: string } | null;
  waits: (keyof LookWords["waits"])[];
}
export interface LooksView {
  /** The person looking may press them. */
  owner: boolean;
  rows: LookSwitchRow[];
  /** The time before hiding, when the AI only lists: the days so far, and how often staff agreed with it. `ready`: that is enough. */
  first: { days: number; agreed: number; of: number; ready: boolean };
}
export interface SetUpView {
  up: UpView;
  switches: SwitchRow[];
  looks: LooksView;
  /** Somebody asks for a switch to come back on, which takes a second yes. */
  asks: SwitchAsk[];
  /** Somebody takes payments for extras here. Without that nobody can buy one, whatever the switch says. */
  sells: boolean;
  /** Nobody else could say yes, so nothing needs a second one. */
  solo: boolean;
}
