import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { StrikeReason } from "../../accounts/accounts.browser.ts";
import { send } from "../../actions/actions.browser.ts";
import type { RefundReason } from "./refunds.browser.ts";
import type { MonthSeen } from "./close.browser.ts";
import type { Asked, Standing } from "./safety.browser.ts";

/** The kinds of ask someone can answer. Each has its line in `KINDS` in asks.ts, and its words under the name here: those about money in the words of the money rooms. */
export const ASK_WORDS = { ban: "for_good", refund: "refund", ai_limit: "ai_limit", sign_ups: "sign_ups", buying: "buying", money_final: "month" } as const;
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
  id: string; about: { id: string; name: string | null }; by: string | null; mine: boolean;
  why: string; at: string; seat: AskSeat;
  /** A yes to it can let money leave, so it takes the six numbers. */
  code?: true;
}
export interface BanAsk extends Waiting { kind: "ban"; reason: StrikeReason }
/** Its reason is one from the refund card, and its `why` says no more than that. */
export interface RefundAsk extends Waiting { kind: "refund"; reason: RefundReason; cents: number }
/** A higher AI limit, about nobody. */
export interface LimitAsk extends Waiting { kind: "ai_limit"; cents: number }
/** The switches that come back on only with a second yes. Each is a kind of ask by its own name. */
export const SECOND_YES = ["sign_ups", "buying"] as const;
export const needsTwo = (name: string) => (SECOND_YES as readonly string[]).includes(name);
/** One of those switches, back on. */
export interface SwitchAsk extends Waiting { kind: (typeof SECOND_YES)[number] }
/** A month to make final, as 2026-08, and all that its check took as known. */
export interface FinalAsk extends Waiting { kind: "money_final"; month: string; seen: MonthSeen }
export type AskRow = BanAsk | RefundAsk | LimitAsk | SwitchAsk | FinalAsk;

/**
 * Sends an ask, or an answer to the ask `id`. `now` is how the account stands after it, which a refusal says too, and
 * `refund` the same of its payments when the ask was about one. `says` is why it was refused, and `code` says it of the six numbers. When no answer came back it may have been kept, so nobody is told that nothing changed.
 */
export async function sendAsk(id: string | null, body: object, { shell, failed }: StaffWords): Promise<{ now?: Asked["standing"]; refund?: Asked["refund"]; code?: CodeProblem; says?: string }> {
  try {
    const response = await send("/api/staff/asks" + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", body },
      ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    if (response.ok || response.status === 409) {
      const { standing: now, refund, code, says } = await response.json() as Asked & { code?: CodeProblem; says?: string };
      return { now, refund, code, says };
    }
    const { status } = response;
    return { says: status === 429 ? shell.limited : status === 404 ? shell.changed : status >= 500 ? failed : shell.nogo };
  } catch { return { says: failed }; }
}

/**
 * Asks for an account to be closed for good, and answers it too for someone who is alone. An ask of theirs whose yes was lost
 * is only answered. When they give another reason or other words this time, it is taken back and asked again, so the record
 * says what they said. `case` is the reported child safety case it is asked from.
 */
export async function askToClose(standing: Standing, ask: { account: string; reason: string; why: string; case?: string }, words: StaffWords): Promise<{ now: Standing; says?: string }> {
  let after: Awaited<ReturnType<typeof sendAsk>> = {}, now = standing;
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
