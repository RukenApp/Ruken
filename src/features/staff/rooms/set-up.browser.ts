import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { SwitchAsk } from "./asks.browser.ts";

export { default as SetUp } from "../SetUp.svelte";

/** Each thing Is everything working asks after. */
export const SERVICES = ["site", "database", "decisions", "writer", "pictures", "links"] as const;
/**
 * How one is. `rules` works by rules of Ruken's own, with nobody outside asked, `practice` is the preview's made-up answers, and
 * `unchecked` is no service for pictures, so new ones show with nobody asked.
 */
export type ServiceState = "working" | "down" | "resting" | "unchecked" | "rules" | "practice";
export interface UpView { checkedAt: number; services: Record<(typeof SERVICES)[number], ServiceState> }

/** Why something is turned off. `other` is typed. */
export const OFF_CODES = ["flood", "broken", "other"] as const;
/** The words of every switch. Those of payouts are with the money rooms' own. */
export const switchWords = ({ setUp }: StaffWords, { payouts }: MoneyDeskWords) => ({ ...setUp.switches, payouts });
export type SwitchKey = keyof ReturnType<typeof switchWords>;
export interface SwitchRow { name: SwitchKey; /** Who turned it off, when and why, or null while it is on. */ off: { at: string; by: string | null; why: string } | null }
export interface SetUpView {
  up: UpView; switches: SwitchRow[];
  /** Somebody asks for a switch to come back on, which takes a second yes. */
  asks: SwitchAsk[];
  /** Somebody takes payments for extras here. Without that nobody can buy one, whatever the switch says. */
  sells: boolean;
  /** Nobody else could say yes, so nothing needs a second one. */
  solo: boolean;
}
