import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { StrikeReason } from "../../accounts/accounts.browser.ts";
import { send } from "../../actions/actions.browser.ts";
import type { Asked } from "./safety.browser.ts";

/** The kinds of ask someone can answer. Each has its line in `KINDS` in asks.ts, and its words under the name here. */
export const ASK_WORDS = { ban: "for_good" } as const;
export type AskKind = keyof typeof ASK_WORDS;
/** The longest why of an ask, and of a no to one. Both go in the record. */
export const ASK_WHY_LONGEST = 500;

/**
 * What someone can do with an ask. `second` answers it. `alone` answers it although it is their own ask or their own first
 * call, because nobody else could. The rest say who else has to: it is their `own` ask, they made the `first` call, or their
 * `job` can't answer this kind.
 */
export type AskSeat = "second" | "alone" | "own" | "first" | "job";
/** An ask that waits for a second yes. `mine` can be taken back. */
export interface AskRow {
  id: string; kind: AskKind; about: { id: string; name: string | null }; by: string | null; mine: boolean;
  why: string; reason: StrikeReason; at: string; seat: AskSeat;
}

/**
 * Sends an ask, or an answer to the ask `id`. `now` is how the account stands after it, which a refusal says too. `says` is
 * why it was refused. When no answer came back it may have been kept, so nobody is told that nothing changed.
 */
export async function sendAsk(id: string | null, body: object, { shell, failed }: StaffWords): Promise<{ now?: Asked["standing"]; says?: string }> {
  try {
    const response = await send("/api/staff/asks" + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", body },
      ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    if (response.ok || response.status === 409) {
      const { standing: now, says } = await response.json() as Asked & { says?: string };
      return { now, says };
    }
    const { status } = response;
    return { says: status === 429 ? shell.limited : status === 404 ? shell.changed : status >= 500 ? failed : shell.nogo };
  } catch { return { says: failed }; }
}
