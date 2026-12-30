import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../../actions/actions.browser.ts";
import type { PayState } from "../../money/money.browser.ts";
import { MONEY_WAIT_MS } from "./asks.browser.ts";

export { default as WhoCanBePaid } from "../money/WhoCanBePaid.svelte";

/** In the order they are shown. `gone`: their account is gone, so nobody is left to pay. */
export const WHO_TABS = ["cant", "small", "held", "ready", "gone"] as const;
export type WhoTab = (typeof WHO_TABS)[number];
/** Someone who is owed money. `name` is null once they left. */
export interface WhoRow {
  creatorCents?: number;
  id: string;
  name: string | null;
  cents: number;
  /** Why they aren't paid, or `ready`. */
  why: PayState;
  /** Coinflow never checked who they are. */
  unchecked: boolean;
  /** Their wallet is new, this payday goes to it, and this person may ask them whether it is theirs. */
  ask: boolean;
  /** Why nobody asks about their new wallet: it is the reader's own, or it came too late and this payday still goes to the bank or the wallet before it. */
  not: "own" | "bank" | "usdc" | null;
}
export interface WhoView {
  /** The month whose payday it is, as 2026-11. Null while no month is final, and then nobody is owed anything yet. */
  month: string | null;
  /** The month that has to be final first. */
  next: string;
  /** The least that is paid. */
  least: number;
  /** Whether this person may open someone's account, and Held payouts. */
  opens: boolean;
  holds: boolean;
  /** Everyone who is owed money is in one of these, and those whose money is held are in `held` with that part of it. */
  tabs: Record<WhoTab, WhoRow[]>;
  /** Those below zero. */
  owes: WhoRow[];
}
/** The money room's line about it: who is owed money and can't be paid. */
export interface WhoPaidRow {
  n: number;
  cents: number;
}

/** How someone stands once they were asked: `confirm`, or what else keeps them from being paid. */
export interface WalletAsked {
  why: PayState;
}
/** What the one who asked reads after it. */
export const askedSaid = (name: string, why: PayState | undefined, { who: w }: MoneyDeskWords) =>
  !why || why === "confirm" ? w.confirmed(name) : w.asked(name, w.why[why]);

/** Asks someone whether their new wallet is theirs. `late`: no answer came back, and they may have been asked. */
export async function askWallet(
  id: string,
  { shell, failed }: StaffWords,
): Promise<Partial<WalletAsked> & { says?: string; late?: true }> {
  try {
    const response = await send(`/api/staff/money/people/${id}/confirm`, { method: "POST", body: { ask: true } }, ((
      url,
      init,
    ) => fetch(url, { ...init, signal: AbortSignal.timeout(MONEY_WAIT_MS) })) as typeof fetch);
    if (response.ok) return (await response.json()) as WalletAsked;
    if (response.status === 409) return (await response.json()) as { says: string };
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
