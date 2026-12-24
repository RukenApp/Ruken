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
  id: string; name: string | null; cents: number;
  /** Why they aren't paid, or `ready`. */
  why: PayState;
  /** Coinflow never checked who they are. */
  unchecked: boolean;
  /** Their wallet is new, and this person may ask them whether it is theirs. */
  ask: boolean;
}
export interface WhoView {
  /** The month whose payday it is, as 2026-11. Null while no month is final, and then nobody is owed anything yet. */
  month: string | null;
  /** The month that has to be final first. */
  next: string;
  /** The least that is paid. */
  least: number;
  /** Whether this person may open someone's account, and Held payouts. */
  opens: boolean; holds: boolean;
  /** Everyone who is owed money is in one of these, and those whose money is held are in `held` with that part of it. */
  tabs: Record<WhoTab, WhoRow[]>;
  /** Those below zero. */
  owes: WhoRow[];
}
/** The money room's line about it: who is owed money and can't be paid. */
export interface WhoPaidRow { n: number; cents: number }

/** Asks someone whether their new wallet is theirs. `late`: no answer came back, and they may have been asked. */
export async function askWallet(id: string, { shell, failed }: StaffWords): Promise<{ says?: string; late?: true }> {
  try {
    const response = await send(`/api/staff/money/people/${id}/confirm`, { method: "POST", body: { ask: true } }, ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(MONEY_WAIT_MS) })) as typeof fetch);
    if (response.ok) return {};
    if (response.status === 409) return await response.json() as { says: string };
    const { status } = response;
    return status >= 500 ? { says: failed, late: true } : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch { return { says: failed, late: true }; }
}
