import { fetchWithin } from "../../../lib/machines/budget.ts";
import { answerTo, MONEY_WAIT_MS } from "../answer.ts";
import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../send.ts";
import type { Searched } from "../../money/money.browser.ts";
import type { CodeProblem, CoinflowSays, SaidAsk } from "./asks.browser.ts";

/** One payout that somebody asks Coinflow about. In cents. */
export interface LostPay extends Searched {
  id: string;
  /** Whose pay it is, or null when they left. `own` is a cash-out by Ruken. `since` is when it was sent. */
  name: string | null;
  own?: true;
  cents: number;
  since: string;
  /** `asked`: what Coinflow wrote waits for a second yes. */
  state: "asking-coinflow" | "asked" | "arrived" | "not-sent" | "came-back";
  /** Why it failed or came back, as a code. */
  reason: string | null;
  /** The answers this person can write down now, and whether nobody else could say yes to one of theirs. */
  can: CoinflowSays[];
  alone: boolean;
  ask: SaidAsk | null;
}
/** After a look, `same` says whether Coinflow said nothing new. After an answer, `done` says whether someone alone said yes with it. */
export type PayoutAnswer = { pay: LostPay | null; same?: boolean; done?: boolean };

/** What each answer is called, and what it does to the payout. */
export const saidWords = (said: CoinflowSays, { payday: { lost: w } }: MoneyDeskWords, own = false) =>
  ({
    arrived: { title: w.arrived, line: w.arrivedLine },
    not_sent: { title: w.never, line: own ? w.own.never : w.neverLine },
    came_back: { title: w.back, line: own ? w.own.back : w.backLine },
  })[said];

/** What both people hold an answer against before they enter it: what Coinflow's search said last, and for one that was never sent that we have a number, which says Coinflow had it. */
export const againstSaid = (
  said: string,
  { search, held }: Searched,
  { payday: { lost: w } }: MoneyDeskWords,
): string[] => [search && w.search[search], said === "not_sent" && held && w.held].flatMap(line => line || []);

/** Asks Coinflow about a payout again, or writes down what it answered. A refusal has the payout as it is now too. `late`: no answer came back, and it may have been kept. */
export async function sendPayout(
  id: string,
  body: object,
  words: StaffWords,
): Promise<{ now?: PayoutAnswer; pay?: LostPay | null; says?: string; code?: CodeProblem; late?: true }> {
  const { yes, no } = await answerTo<PayoutAnswer, { pay?: LostPay | null; says?: string; code?: CodeProblem }>(
    send("/api/staff/money/payouts/" + id, { method: "PUT", body }, fetchWithin(MONEY_WAIT_MS)),
    words,
  );
  return no ?? { now: yes };
}
