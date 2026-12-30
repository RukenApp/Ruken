import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../send.ts";
import { MONEY_WAIT_MS, type CodeProblem, type PaydayAsk } from "./asks.browser.ts";
import type { LostPay } from "./lost-pay.browser.ts";

export { default as Payday } from "../money/Payday.svelte";

/** A list as someone saw it, sent back with the yes to it. In cents. */
export interface SeenList {
  count: number;
  cents: number;
  hash: string;
}
/** One person on a list. */
export interface PayRow {
  /** Null when they left. */
  name: string | null;
  cents: number;
  state: "ready" | "left_out" | "sending" | "sent" | "paid" | "failed" | "returned";
  /** Why it failed or was left out, as a code. */
  reason: string | null;
  /** Where it goes, by its last four. Null once that is deleted. */
  way: { kind: "bank" | "usdc"; last4: string } | null;
  /** Their pay was refused on two lists before and no bank or wallet is to blame, so someone looks first. */
  twice: boolean;
  /** The payout's id when it was paid, because it can still come back. */
  paid?: string;
}
export type PaydayState = "not-yet" | "ready" | "asked" | "approved" | "sending" | "short" | "stopped" | "done";
/** How many people, and how much in cents. */
export interface Some {
  n: number;
  cents: number;
}
/**
 * Something to look at before a list is agreed to. `young`: over half of a game's paid hours came from new accounts, and `id` is the game's. `wallet`: someone on the list saved
 * a wallet just before the 10th, their `first` one or another. `ask` says whether this person may ask them about it, and `not` why nobody does, with their page's address to hold their money by.
 * `big`: someone gets over five times their last pay. `own`: `n` games' shares that are partly the reader's own, so somebody else looks at them.
 */
export type PaydayLookRow = { id: string; /** Null when they left. */ name: string | null } & (
  | { kind: "young" | "big"; cents: number }
  | { kind: "own"; n: number }
  | { kind: "few"; open: boolean; people: number; games: number }
  | { kind: "players"; open: boolean; young: boolean; refunded: boolean }
  | {
      kind: "wallet";
      at: string;
      first: boolean;
      ask: boolean;
      not: "newer" | "leaving" | "own" | "confirm" | "suspended" | "under-18" | null;
      handle: string | null;
    }
);
export interface PaydayView {
  now: number;
  /** Whether this person may start and stop one, and whether nobody else can say yes to theirs. */
  can: boolean;
  alone: boolean;
  state: PaydayState;
  /** The day of it, as 2026-12-15, and the month it pays for, with the day that went final. The day is null while no month is final. */
  day: string | null;
  month: string;
  finalOn: string | null;
  /** The month that has to be final before the next payday, when there is nothing to start now. */
  waitsFor: string | null;
  /** Payouts are turned off in Set up. */
  off: boolean;
  /** What makers are owed as things are now. Null for a list of before. */
  owed: { all: number; least: number; held: number; small: Some; cant: Some } | null;
  /** What to look at first. Null when there is no list to agree to. */
  look: PaydayLookRow[] | null;
  /** Whether this person may open someone's account, and Held payouts. */
  opens: boolean;
  holds: boolean;
  /** The list that can be started now, and how many on it had their bank or wallet refused before. */
  next: (SeenList & { refused: number }) | null;
  /** The list there is. A name is null when they left staff, and `ended` has no name when nobody stopped it. */
  run: {
    id: string;
    by: string | null;
    mine: boolean;
    at: string;
    /** What was sent of it, also when it came back, and how many nobody knows about yet. */ went: Some;
    onWay: number;
    yes: { by: string | null; mine: boolean; at: string; alone: boolean } | null;
    ended: { by: string | null; person: boolean; why: string } | null;
  } | null;
  people: PayRow[];
  creators?: { listed: number; sent: number };
  ask: PaydayAsk | null;
  /** The payouts somebody asks Coinflow about, and one that was picked. A list of before has only that one. */
  lost: LostPay[];
  /** The other lists there were, the newest first. */
  before: PastList[];
}
export interface PastList {
  id: string;
  day: string;
  state: "asked" | "approved" | "done" | "stopped";
  went: Some;
}
/** The money room's line about it. */
export interface PaydayRow {
  day: string | null;
  month: string;
  state: PaydayState;
  ask: "asked" | "yours" | null;
  n: number;
  all: number;
}

export type StartAnswer = {
  view: PaydayView;
  /** Someone alone said yes with it. */ done: boolean;
  /** How many people nothing new was heard about. */ notAsked: number;
};
/** Why a list wasn't started, for one that Coinflow holds too little for. In cents. */
export interface Short {
  has: number;
  needs: number;
}

/** Why a payout failed or came back. */
export function failedWhy(
  { state, reason }: Pick<PayRow, "state" | "reason">,
  { payday: { why: w } }: MoneyDeskWords,
): string {
  const said: Record<string, string> = {
    bank: w.bank,
    wallet: w.wallet,
    person: w.person,
    short: w.short,
    "not-sent": w.never,
  };
  return state === "returned" && reason !== "wallet" ? w.returned : (said[reason ?? ""] ?? w.other);
}

/** Before the list is made the provider is asked about those who were refused, then about ID checks, and then what it holds. */
export const START_WAIT_MS = 130_000 + MONEY_WAIT_MS;

/** Starts a payday, or stops one. A refusal has the page as it is now too. `late`: no answer came back, and it may have been kept. */
export async function pressPayday<T>(
  run: string | null,
  body: object,
  { shell, failed }: StaffWords,
): Promise<{ now?: T; view?: PaydayView; says?: string; short?: Short; code?: CodeProblem; late?: true }> {
  try {
    const response = await send(
      "/api/staff/money/payday" + (run ? "/" + run : ""),
      { method: run ? "PUT" : "POST", body },
      ((url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(run ? MONEY_WAIT_MS : START_WAIT_MS) })) as typeof fetch,
    );
    if (response.ok) return { now: (await response.json()) as T };
    if (response.status === 409)
      return (await response.json()) as { view?: PaydayView; says?: string; short?: Short; code?: CodeProblem };
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
