import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../send.ts";
import { monthOf } from "../views.ts";
import { MONEY_WAIT_MS, type CodeProblem, type FixAsk } from "./asks.browser.ts";

export { default as FixForm } from "../money/FixForm.svelte";

/** Something that doesn't fit the books, as the daily job names it. `number` is Coinflow's own. In cents. */
export interface OddRow {
  id: string;
  what: "payment" | "refund" | "dispute";
  why: "amount" | "clash" | "payment" | "settled";
  cents: number;
  number: string;
}
/** All a fix does, for both people to read before their yes. */
export interface FixSeen {
  /** For a maker, above zero gives them money and below zero takes some off. For the books, above zero is more at Coinflow than they say. */
  cents: number;
  /** Null when it is only about Ruken's books. The name is null when they left. */
  maker: { name: string | null } | null;
  /** The month it is written in now, as 2027-04, whose statement it goes on. */
  month: string;
  /** The month it puts right, and what the maker reads. */
  about: string | null;
  says: string | null;
  settles: Omit<OddRow, "id"> | null;
}
/** What a fix would do, and whether nobody else could say yes to it. */
export interface FixLook {
  fix: FixSeen;
  alone: boolean;
}
export interface FixView {
  now: number;
  can: boolean;
  /** Nobody ever paid, so there is nothing to put right. */
  early: boolean;
  /** The months that are final, the newest first. */
  months: string[];
  /** `sure` is false when Coinflow didn't list every dispute. */
  odd: OddRow[];
  sure: boolean;
  /** The newest ask for a fix, answered or not. A press on an older page is refused, so one whose answer was lost is never made twice. */
  last: string | null;
  asks: FixAsk[];
}
/** The money room's line about it: a fix waits for a second yes, and `yours` for this person's. */
export interface FixRow {
  ask: "asked" | "yours" | null;
}

export type FixBody = { cents: number; why: string; odd?: string } & (
  { against: "books" } | { against: "maker"; studio: string; about: string }
);

/** The words of an ask for a fix, by what it is: a line for a maker, the books alone, or 0 that only settles something. */
export function fixWords({ maker, cents, month }: FixSeen, { two: { asks } }: MoneyDeskWords, locale: string) {
  return maker
    ? { ...asks.fix, does: asks.fix.does(monthOf(month + "-15", locale)) }
    : cents
      ? asks.fix_books
      : asks.settle;
}
/** What it is, by Coinflow's number, and why it doesn't fit. */
export const oddWords = ({ what, why, number }: Omit<OddRow, "id" | "cents">, { close, ruken }: MoneyDeskWords) => ({
  what: close.differ[what](number),
  why: ruken.odd.why[why === "payment" ? "unknown" : why],
});

/** Looks at what a fix would do, or asks for it. `code`: the six numbers didn't count. `late`: no answer came back, and it may have been kept. */
export async function sendFix<T>(
  body: FixBody & ({ look: true } | { code: string; alone: boolean; last: string | null }),
  { shell, failed }: StaffWords,
): Promise<{ now?: T; says?: string; code?: CodeProblem; late?: true }> {
  try {
    const response = await send("/api/staff/money/fixes", { method: "POST", body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(MONEY_WAIT_MS) })) as typeof fetch);
    if (response.ok) return { now: (await response.json()) as T };
    if (response.status === 409) return (await response.json()) as { says?: string; code?: CodeProblem };
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
