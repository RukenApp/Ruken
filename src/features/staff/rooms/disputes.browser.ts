import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../send.ts";
import { MONEY_WAIT_MS, type CodeProblem, type GiveBackAsk, type RefundAsk } from "./asks.browser.ts";

export { default as DisputeCase } from "../money/DisputeCase.svelte";
export { default as Disputes } from "../money/Disputes.svelte";

/** What losing a dispute takes from each place, in cents, and the month it is written in, as 2027-04. All of it together is what was paid. */
export interface Losing {
  month: string;
  /** What comes off one studio's statement of that month. The name is null when that maker left. */
  maker: { name: string | null; cents: number } | null;
  /** The makers' pool of that month, and money of a long membership that isn't shared out yet. */
  pool: number;
  later: number;
  tax: number;
  /** What Ruken had kept of it, and what Ruken pays besides. */
  ruken: number;
  costs: number;
  /** The payment was given back once already, so Ruken alone pays. */
  again: boolean;
}
export type DisputeState = "open" | "answered" | "won" | "lost";
interface Disputed {
  id: string;
  /** Who paid. Null when they left. */
  name: string | null;
  cents: number;
  /** An extra's name, or null for a membership. */
  thing: string | null;
  state: DisputeState;
  /** The last moment to answer. */
  by: string;
}
/** `asked`: giving it back waits for a second yes, and `yours` for this person's. */
export type DisputeRow = Disputed & {
  ask: "asked" | "yours" | null;
  /** Ruken said it won't fight it. */ giving: boolean;
  endedAt: string | null;
};
export interface DisputesView {
  /** The first to answer first, then those the bank has, then what ended lately. */
  rows: DisputeRow[];
  /** Those only Coinflow has, because their payment waits for its fee. `sure` is false when it didn't say all of them. */
  coming: { cents: number; by: string }[];
  sure: boolean;
  /** Membership payments given back this month and the one before, and by whom. */
  refunds: { month: string; n: number; cents: number; by: (string | null)[] }[];
  /** Refunds that wait for this person's yes. */
  asks: RefundAsk[];
}
export type DisputeView = Disputed & {
  now: number;
  /** The payment it is about, by our own id. */
  payment: string;
  game: string | null;
  /** The bank's own word for why. */
  reason: string;
  paidAt: string;
  /** How long they played since that day, in seconds, without today. Null when they left. */
  played: number | null;
  /** What Ruken answered. Null while it is open, and when nobody answered it here. */
  answer: "fight" | "give_back" | null;
  answered: { at: string; who: string | null; words: string | null } | null;
  /** What losing it now would take, or what it took. Null once it is won. */
  losing: Losing | null;
  /** The bank's fee that Ruken paid. */
  fee: number;
  /** The bank said something else before. */
  turned: boolean;
  /** Whether this person may answer it, whether it is their own money while somebody else can answer, and whether nobody else can say yes to giving it back. */
  can: boolean;
  own: boolean;
  alone: boolean;
  ask: GiveBackAsk | null;
};
/** The money room's line about them. `n` need an answer and nobody asked anything yet. */
export interface DisputesRow {
  n: number;
  ask: "asked" | "yours" | null;
}

/** The longest answer to a bank. It is kept in the record too. */
export const FIGHT_LONGEST = 500;

/** Answers a dispute. `now` is how it stands after it, which a refusal says too. `late`: no answer came back, and it may have been kept. */
export async function answerBank(
  id: string,
  body: { fight: string } | { giveBack: true; why: string; code: string; alone: boolean },
  { shell, failed }: StaffWords,
): Promise<{ now?: DisputeView; says?: string; code?: CodeProblem; late?: true }> {
  try {
    const response = await send("/api/staff/money/disputes/" + id, { method: "PUT", body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(MONEY_WAIT_MS) })) as typeof fetch);
    if (response.ok) return { now: (await response.json()) as DisputeView };
    if (response.status === 409)
      return (await response.json()) as { now?: DisputeView; says?: string; code?: CodeProblem };
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
