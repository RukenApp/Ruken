import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../send.ts";
import { MONEY_WAIT_MS, type CashOutAsk, type CodeProblem, type Place, type WayAsk } from "./asks.browser.ts";
import type { LostPay } from "./lost-pay.browser.ts";

export { default as CashOut } from "../money/CashOut.svelte";

/** A cash-out that somebody said yes to. In cents. */
export interface PastCashOut {
  id: string;
  cents: number;
  at: string;
  /** `next`: the hourly job sends it. `gone`: it is on its way. `less` and `way`: it never went, because less was ready by then, or the owner had chosen another place. `stopped`: somebody stopped it before that. */
  state: "next" | "gone" | "paid" | "failed" | "returned" | "less" | "way" | "stopped";
  /** Why it failed, as a code. */
  reason: string | null;
  /** What whoever stopped it wrote. */
  why: string | null;
  way: Place | null;
  fee: number | null;
  /** Who asked and who said yes, null when they left staff. */
  by: string | null;
  yes: string | null;
  alone: boolean;
}
export interface CashOutView {
  now: number;
  /** Whether this person may ask for one, whether nobody else can say yes to theirs, and whether they may change where it goes and what is kept back. */
  can: boolean;
  alone: boolean;
  owner: boolean;
  /** Payouts are turned off in Set up. */
  off: boolean;
  /**
   * What is ready by our books, in cents, and all it is made of. The first less the others is `ready`, or `short` below zero. `owing` is what makers owe Ruken, and `fees` what Coinflow may
   * still take for sending. `owed` and `later` are other people's, and in none of it.
   */
  sum: {
    kept: number;
    lost: number;
    owing: number;
    drawn: number;
    costs: number;
    back: number;
    fees: number;
    less: number;
    ready: number;
    short: number;
    owed: number;
    later: number;
  };
  /** One waits for its yes or to be sent, or nobody knows yet whether it went. There is no other until then. */
  open: boolean;
  /** Why the one that goes out next won't, as things are now: less is ready, the owner chose another place, or Coinflow has to explain a payout first. */
  holds: "less" | "way" | "odd" | null;
  /** The payouts Coinflow answered about with another payout's number. While there is one, nothing is cashed out. `own` is a cash-out. */
  odd: { id: string; own: boolean }[];
  /** Where Ruken's money can go: a bank, a wallet, or both. */
  places: (Place & { id: string })[];
  ask: CashOutAsk | null;
  /** New places that wait for a second yes. */
  ways: WayAsk[];
  /** The newest one was told no. */
  no: { by: string | null; why: string } | null;
  lost: LostPay[];
  /** The newest first. */
  before: PastCashOut[];
}
/** The money room's line about it. */
export interface CashOutRow {
  ready: number;
  ask: "asked" | "yours" | null;
}
/** After a press. `done`: nobody has to say yes to it any more. */
export interface CashOutAnswer {
  view: CashOutView;
  done: boolean;
}

/** Coinflow is asked about the ones that failed, and then what it holds, before a cash-out is asked for. */
const ASK_WAIT_MS = 60_000 + MONEY_WAIT_MS;
const PRESSES = {
  ask: ["POST", "cash-out", ASK_WAIT_MS],
  stop: ["PUT", "cash-out", MONEY_WAIT_MS],
  way: ["PUT", "way", MONEY_WAIT_MS],
  keep: ["PUT", "reserve", MONEY_WAIT_MS],
} as const;
/** Asks for a cash-out, stops the one with this `id`, asks to change where the money goes, or changes what is kept back. A refusal has the page as it is now too. `late`: no answer came back, and it may have been kept. */
export async function pressCashOut(
  what: keyof typeof PRESSES,
  body: object,
  { shell, failed }: StaffWords,
  id = "",
): Promise<{ now?: CashOutAnswer; view?: CashOutView; says?: string; code?: CodeProblem; late?: true }> {
  const [method, path, wait] = PRESSES[what];
  try {
    const response = await send("/api/staff/money/" + path + (id && "/" + id), { method, body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(wait) })) as typeof fetch);
    if (response.ok) return { now: (await response.json()) as CashOutAnswer };
    if (response.status === 409)
      return (await response.json()) as { view?: CashOutView; says?: string; code?: CodeProblem };
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
