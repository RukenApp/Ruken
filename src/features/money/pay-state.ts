import { waysFixedAt, type Day, type Month } from "./calendar.ts";
import { rulesFor } from "./rules.ts";

// Can this person be paid now? One rule, for the Studio, the payday list, the staff's list of people and the send.

/** In the order they are asked: the first that fits is the answer. */
export const PAY_STATES = [
  "off",
  "suspended",
  "in-flight",
  "owes",
  "nothing",
  "under-18",
  "no-way",
  "bank-no",
  "confirm",
  "checking",
  "check-no",
  "tax",
  "next-time",
  "small",
  "pay-no",
  "ready",
] as const;
export type PayState = (typeof PAY_STATES)[number];

/** A bank or a wallet someone saved. A change is a new one. */
export interface SavedWay {
  addedAt: Date;
  refusedAt: Date | null;
  confirmAskedAt: Date | null;
  confirmedAt: Date | null;
}

const newest = <T extends SavedWay>(ways: readonly T[]) =>
  ways.toSorted((a, b) => b.addedAt.getTime() - a.addedAt.getTime())[0] ?? null;

/** The way a month's payday uses: the newest one saved before the 10th began. */
export const wayFor = <T extends SavedWay>(ways: readonly T[], month: Month): T | null =>
  newest(ways.filter(({ addedAt }) => addedAt < waysFixedAt(month)));

/** Staff asked whether it is theirs, and they haven't said yes since. */
export const unconfirmed = ({ confirmAskedAt, confirmedAt }: Pick<SavedWay, "confirmAskedAt" | "confirmedAt">) =>
  !!confirmAskedAt && !(confirmedAt && confirmedAt >= confirmAskedAt);

/** The newest way, when it is a wallet that its owner can still be asked about: on their page they can say yes only to the newest one, and only while nothing else is wrong with it. Null when they were asked about it before. */
export function asksAbout<T extends SavedWay & { kind: "bank" | "usdc" }>({
  ways,
  under18,
  onHold,
  leaving,
}: Pick<Payee, "under18" | "onHold" | "leaving"> & { ways: readonly T[] }): T | null {
  const way = newest(ways);
  return way?.kind === "usdc" && !way.refusedAt && !way.confirmAskedAt && !under18 && !onHold && !leaving ? way : null;
}

export interface Payee {
  /** The payouts port is `off`. */
  off: boolean;
  onHold: boolean;
  /** An earlier payout is still `sending`, or the provider answered about another one when it was asked what became of it. */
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

/**
 * What still stands in the way of a pay, were there one: the same rule, for the pages where a person puts it right. At `list` it asks
 * about that month's payday, and at `send` about the newest way whenever it was saved.
 */
export const wayState = (
  one: Pick<Payee, "under18" | "ways" | "check" | "tax">,
  month: Month,
  at: "list" | "send" = "send",
) =>
  payState(
    { ...one, off: false, onHold: false, inFlight: false, owedCents: 1n, leaving: true, refusedTwice: false },
    month,
    at,
  );

/** The newest bank or the newest wallet. `refused` is one that a pay couldn't get to. */
export interface PlaceToPay {
  way: string;
  kind: "bank" | "usdc";
  last4: string;
  refused: boolean;
}
/** A payday, and the bank or wallet it goes to. */
export type SetPay = Pick<PlaceToPay, "kind" | "last4"> & { day: Day };

/** What the tax form's page shows its owner. The form itself, and every number in it, stays with the tax company. */
export interface TaxForm {
  state: Payee["tax"];
  /** Where they last said they pay tax, which picks the form. */
  where: "us" | "other" | null;
  /** They are under 18, so no form opens for them yet. */
  young: boolean;
}

/** What How you're paid shows its owner. Nothing here is an amount, a token or, but for the one case below, an address. */
export interface PayPage {
  /** What still stands in the way of a pay, were there one. */
  state: PayState;
  check: Payee["check"];
  tax: Payee["tax"];
  bank: PlaceToPay | null;
  wallet: PlaceToPay | null;
  /** Where their money goes now. */
  now: "bank" | "usdc" | null;
  /** Their next pay, or null while no day can be promised, as on Money. */
  next: (SetPay & { cents: number }) | null;
  /** Between the 10th and payday: that payday is made with the way it was fixed with, and a change now starts on `from`. */
  set: (SetPay & { from: Day }) | null;
  /** The whole wallet, only while staff ask its owner whether it is theirs. */
  ask: { way: string; address: string; /** It is the only one they ever saved. */ first: boolean } | null;
}
