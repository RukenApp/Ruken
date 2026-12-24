import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../../actions/actions.browser.ts";
import type { HoldReason } from "../../money/money.browser.ts";
import { MONEY_WAIT_MS, type CodeProblem, type HeldAccount, type HoldAsk } from "./asks.browser.ts";

export { default as HeldMoney } from "../money/HeldMoney.svelte";

/** Money that is held: one game's share of a studio's month, or all of that month. */
export interface HeldMoneyRow {
  id: string;
  /** Null when it is the whole month. */
  game: string | null;
  /** Its maker's name. */
  studio: string | null;
  /** As 2027-03. */
  month: string;
  cents: number;
  /** The reason that everyone it is taken from reads, and what whoever held it wrote for staff. */
  says: HoldReason; note: string | null;
  /** The accounts it was for, the most first. None when it is a whole share. */
  accounts: HeldAccount[];
  /** Someone it was taken from has no account any more, so it can't be paid. */
  gone: boolean;
  by: string | null; at: string;
  /** When the suspension of its maker ends, while one runs. */
  until: string | null;
  /** The ask to end it, for someone who may move money. `asked` is all that anyone else is told of one. */
  ask: HoldAsk | null; asked: boolean;
  /** Nobody else can say yes to ending it. */
  alone: boolean;
}
export interface HoldsView {
  now: number;
  rows: HeldMoneyRow[];
  /** Whether this person may end one. A Checker only holds. `two`: each of them takes two people whoever asks, so the page may say so. */
  can: boolean; two: boolean;
  /** The month whose pool gets money from fake plays, as 2027-04. */
  pool: string;
}
/** The money room's line about them. `yours`: one waits for this person's yes. */
export interface HoldsRow { n: number; cents: number; ask: "asked" | "yours" | null }

/** The longest note about a hold. */
export const HOLD_NOTE_LONGEST = 300;
/** The most accounts one press can tick. */
export const MOST_TICKED = 100;

/** Asks to pay held money after all, or to give it to the pool. `done`: this person was alone, so it is done. `late`: no answer came back, and it may have been kept. */
export async function askToEnd(id: string, body: { end: "pay" | "fake"; why: string; code: string; alone: boolean }, { shell, failed }: StaffWords): Promise<{ done?: boolean; says?: string; code?: CodeProblem; late?: true }> {
  try {
    const response = await send("/api/staff/money/holds/" + id, { method: "PUT", body }, ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(MONEY_WAIT_MS) })) as typeof fetch);
    if (response.ok || response.status === 409) return await response.json() as { done?: boolean; says?: string; code?: CodeProblem };
    const { status } = response;
    return status >= 500 ? { says: failed, late: true } : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch { return { says: failed, late: true }; }
}
