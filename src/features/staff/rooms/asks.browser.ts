import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { StrikeReason } from "../../accounts/accounts.browser.ts";
import { send } from "../send.ts";
import type { HoldReason, Searched } from "../../money/money.browser.ts";
import type { RefundReason } from "./refunds.browser.ts";
import type { MonthBooks, MonthSeen } from "./close.browser.ts";
import type { Losing } from "./disputes.browser.ts";
import type { FixSeen } from "./fixes.browser.ts";
import type { Asked, Standing } from "./safety.browser.ts";

/** The kinds of ask someone can answer. Each has its line in `KINDS` in asks.ts, and its words under the name here: those about money in the words of the money rooms. A fix has three, and `fixWords()` picks. */
export const ASK_WORDS = {
  ban: "for_good",
  refund: "refund",
  ai_limit: "ai_limit",
  sign_ups: "sign_ups",
  buying: "buying",
  payouts: "payouts",
  money_final: "month",
  money_give_back: "give_back",
  money_fix: "fix_books",
  money_payday: "payday",
  money_hold_paid: "hold_paid",
  money_hold_fake: "hold_fake",
  money_said: "coinflow_said",
  money_cash_out: "cash_out",
  money_way: "way",
} as const;
export type AskKind = keyof typeof ASK_WORDS;
/** The longest why of an ask, and of a no to one. Both go in the record. */
export const ASK_WHY_LONGEST = 500;

/**
 * What someone can do with an ask. `second` answers it. `alone` answers it although it is their own ask or their own first
 * call, because nobody else could. The rest say who else has to: it is their `own` ask, they made the `first` call or it is their own money, or their
 * `job` can't answer this kind.
 */
export type AskSeat = "second" | "alone" | "own" | "first" | "job";
/**
 * Why the six numbers of a press didn't count. `used`: they were right, and someone signed in or pressed with them already. `locked`: that was the
 * fifth wrong try in 15 minutes, which shuts the staff door too. */
export type CodeProblem = "wrong" | "used" | "locked";
/** An ask that waits for a second yes. `mine` can be taken back. The id in `about` is empty when it is about no account. */
export interface Waiting {
  id: string;
  about: { id: string; name: string | null };
  by: string | null;
  mine: boolean;
  why: string;
  at: string;
  seat: AskSeat;
  /** A yes to it can let money leave, so it takes the six numbers. */
  code?: true;
}
export interface BanAsk extends Waiting {
  kind: "ban";
  reason: StrikeReason;
}
/** Its reason is one from the refund card, and its `why` says no more than that. */
export interface RefundAsk extends Waiting {
  kind: "refund";
  reason: RefundReason;
  cents: number;
}
/** A higher AI limit, about nobody. */
export interface LimitAsk extends Waiting {
  kind: "ai_limit";
  cents: number;
}
/** The switches that come back on only with a second yes. Each is a kind of ask by its own name. */
export const SECOND_YES = ["sign_ups", "buying", "payouts"] as const;
export const needsTwo = (name: string) => (SECOND_YES as readonly string[]).includes(name);
/** One of those switches, back on. */
export interface SwitchAsk extends Waiting {
  kind: (typeof SECOND_YES)[number];
}
/** A month to make final, as 2026-08, all that its check took as known, and what our books have of it. */
export interface FinalAsk extends Waiting {
  kind: "money_final";
  month: string;
  seen: MonthSeen;
  books: MonthBooks;
}
/** A dispute to give back, by its id, and what that takes from each place. The name in `about` is who paid. */
export interface GiveBackAsk extends Waiting {
  kind: "money_give_back";
  dispute: string;
  cents: number;
  losing: Losing | null;
}
/** A mistake to put right, and all that does. The name in `about` is the maker's. */
export interface FixAsk extends Waiting {
  kind: "money_fix";
  cents: number;
  fix: FixSeen;
}
/** A payday, by the first day any of it is sent: how many people get how much. The yes sends these back, with the hash of the list. */
export interface PaydayAsk extends Waiting {
  kind: "money_payday";
  day: string;
  n: number;
  cents: number;
  hash: string;
}
/** Held money to pay after all, or to give to the makers' pool, by the hold's id. The name in `about` is its game's, or its studio's when all of a month is held. `held` is null once it isn't held any more. */
export interface HoldAsk extends Waiting {
  kind: "money_hold_paid" | "money_hold_fake";
  hold: string;
  cents: number;
  held:
    | ({
        studio: string | null;
        /** As 2027-03. */ month: string;
        /** Where the plays behind it are, for someone who may open those. */ plays: string | null;
        /** Someone closed their account since the ask, so paying it moves less than was asked for, and it can only be asked again. */ moved: boolean;
      } & HeldBehind)
    | null;
}
/** What both the hold and the ask to end it say of the money. */
export interface HeldBehind {
  pay?: {
    source: string | null;
    studioFirst: boolean;
    conflict?: boolean;
    players: { made: string; came: string | null; cents: number }[];
  };
  /** What of it is of someone who closed their account. Paying the rest leaves this held. */
  stays: number;
  /** The reason that everyone it is taken from reads, and what whoever held it wrote for staff. */
  says: HoldReason;
  note: string | null;
  /** The accounts it was for, the most first. None when it is a whole share. */
  accounts: HeldAccount[];
  /** Some of it is the reader's own and somebody else can look, so `note` and `accounts` are left out. */
  own: boolean;
}
/** An account a hold was for, without its name: when it was made, how long it played and what it brought. */
export interface HeldAccount {
  made: string;
  seconds: number;
  cents: number;
}
/** What Coinflow can have written about a payout nobody can explain. */
export type CoinflowSays = "arrived" | "not_sent" | "came_back";
/** What Coinflow wrote about a payout, by the payout's id, with Coinflow's own number for it. The name in `about` is whose pay it is. `own` is a cash-out by Ruken. */
export interface SaidAsk extends Waiting, Searched {
  kind: "money_said";
  own?: true;
  payout: string;
  said: CoinflowSays;
  number: string | null;
  cents: number;
}
/** A bank or a wallet of Ruken's, by its last four. */
export interface Place {
  kind: "bank" | "usdc";
  last4: string;
}
export const placeWords = ({ kind, last4 }: Place, { cashOut: w }: MoneyDeskWords) =>
  (kind === "bank" ? w.bank : w.wallet)(last4);
/** A cash-out of Ruken's own share, and where it goes. */
export interface CashOutAsk extends Waiting {
  kind: "money_cash_out";
  cents: number;
  way: Place | null;
}
/** Another place for Ruken's money. `address` is the whole address of a wallet, for whoever can say yes to it and the owner who asked, and null for everyone else. */
export interface WayAsk extends Waiting {
  kind: "money_way";
  way: Place;
  address: string | null;
}
export type AskRow =
  | BanAsk
  | RefundAsk
  | LimitAsk
  | SwitchAsk
  | FinalAsk
  | GiveBackAsk
  | FixAsk
  | PaydayAsk
  | HoldAsk
  | SaidAsk
  | CashOutAsk
  | WayAsk;

/** How long an answer about money is waited for. It takes its turn in the books, which can be 10 seconds, and a month that goes final may take 60 after that. */
export const MONEY_WAIT_MS = 75_000;

/**
 * Sends an ask, or an answer to the ask `id`. `now` is how the account stands after it, which a refusal says too, and
 * `refund` the same of its payments when the ask was about one. `says` is why it was refused, and `code` says it of the six numbers. When no answer came back it may have been kept, so nobody is told that nothing changed: then it is `late`.
 */
export async function sendAsk(
  id: string | null,
  body: object,
  { shell, failed }: StaffWords,
  wait = WAIT_BUDGET_MS,
): Promise<{ now?: Asked["standing"]; refund?: Asked["refund"]; code?: CodeProblem; says?: string; late?: true }> {
  try {
    const response = await send("/api/staff/asks" + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", body }, ((
      url,
      init,
    ) => fetch(url, { ...init, signal: AbortSignal.timeout(wait) })) as typeof fetch);
    if (response.ok || response.status === 409) {
      const {
        standing: now,
        refund,
        code,
        says,
      } = (await response.json()) as Asked & { code?: CodeProblem; says?: string };
      return { now, refund, code, says };
    }
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}

/**
 * Asks for an account to be closed for good, and answers it too for someone who is alone. An ask of theirs whose yes was lost
 * is only answered. When they give another reason or other words this time, it is taken back and asked again, so the record
 * says what they said. `case` is the reported child safety case it is asked from.
 */
export async function askToClose(
  standing: Standing,
  ask: { account: string; reason: string; why: string; case?: string },
  words: StaffWords,
): Promise<{ now: Standing; says?: string }> {
  let after: Awaited<ReturnType<typeof sendAsk>> = {},
    now = standing;
  if (now.ask?.mine && (now.ask.reason !== ask.reason || now.ask.why !== ask.why)) {
    after = await sendAsk(now.ask.id, { do: "take-back" }, words);
    now = after.now ?? now;
  }
  if (!after.says && !now.ask) {
    after = await sendAsk(null, { kind: "ban", ...ask }, words);
    now = after.now ?? now;
  }
  if (!after.says && now.ask?.mine && now.ask.seat === "alone") {
    after = await sendAsk(now.ask.id, { do: "yes" }, words);
    now = after.now ?? now;
  }
  return { now, says: after.says };
}
