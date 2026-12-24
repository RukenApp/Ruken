import { waysFixedAt, type Month } from "./calendar.ts";
import { rulesFor } from "./rules.ts";

// Can this person be paid now? One rule, for the Studio, the payday list, the staff's list of people and the send.

/** In the order they are asked: the first that fits is the answer. */
export const PAY_STATES = [
  "off", "suspended", "in-flight", "owes", "nothing", "under-18", "no-way", "bank-no", "confirm", "checking", "check-no", "tax", "next-time", "small", "pay-no", "ready",
] as const;
export type PayState = (typeof PAY_STATES)[number];

/** A bank or a wallet someone saved. A change is a new one. */
export interface SavedWay {
  addedAt: Date;
  refusedAt: Date | null;
  confirmAskedAt: Date | null;
  confirmedAt: Date | null;
}

const newest = <T extends SavedWay>(ways: readonly T[]) => ways.toSorted((a, b) => b.addedAt.getTime() - a.addedAt.getTime())[0] ?? null;

/** The way a month's payday uses: the newest one saved before the 10th began. */
export const wayFor = <T extends SavedWay>(ways: readonly T[], month: Month): T | null => newest(ways.filter(({ addedAt }) => addedAt < waysFixedAt(month)));

/** Staff asked whether it is theirs, and they haven't said yes since. */
export const unconfirmed = ({ confirmAskedAt, confirmedAt }: Pick<SavedWay, "confirmAskedAt" | "confirmedAt">) => !!confirmAskedAt && !(confirmedAt && confirmedAt >= confirmAskedAt);

export interface Payee {
  /** The payouts port is `off`. */
  off: boolean;
  onHold: boolean;
  /** An earlier payout is still `sending`. */
  inFlight: boolean;
  /** From final months, with held money already taken out. Below zero when they owe it back. */
  owedCents: bigint;
  under18: boolean;
  /** Every way they have saved. For a send, only the one the payout was listed with. */
  ways: readonly SavedWay[];
  /** The provider's ID check. */
  check: "none" | "waiting" | "passed" | "failed";
  tax: "none" | "done" | "fix";
  /** They are deleting their account, so there is no least amount. */
  leaving: boolean;
  /** The provider refused their pay on two lists for another reason than their bank or wallet, and nothing went to them since: `refusedTwice()`. */
  refusedTwice: boolean;
}

/**
 * Whether someone can be paid on a month's payday, or the first reason why not. At `send` the list was already made, so the 10th,
 * the least amount and what was refused before are not asked again.
 */
export function payState(payee: Payee, month: Month, at: "list" | "send" = "list"): PayState {
  const { owedCents, ways, check, tax } = payee;
  if (payee.off) return "off";
  if (payee.onHold) return "suspended";
  if (payee.inFlight) return "in-flight";
  if (owedCents < 0n) return "owes";
  if (owedCents === 0n) return "nothing";
  if (payee.under18) return "under-18";

  // A good way from before the 10th is paid, whatever was saved since. Otherwise the newest one says what is wrong.
  const due = at === "send" ? newest(ways) : wayFor(ways, month);
  const way = due && !due.refusedAt && !unconfirmed(due) ? due : newest(ways);
  if (!way) return "no-way";
  if (way.refusedAt) return "bank-no";
  if (unconfirmed(way)) return "confirm";
  if (check === "waiting") return "checking";
  // Nobody is checking someone who never went through it, so they too are told what to do.
  if (check !== "passed") return "check-no";
  if (tax !== "done") return "tax";
  if (way !== due) return "next-time";
  if (at === "send") return "ready";
  if (!payee.leaving && owedCents < rulesFor(month).leastCents) return "small";
  return payee.refusedTwice ? "pay-no" : "ready";
}

/** Whether a list has them. Someone who was refused twice is on it too: nothing else would ever find out that it was put right. */
export const isListed = (state: PayState) => state === "ready" || state === "pay-no";
