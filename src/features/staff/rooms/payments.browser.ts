import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../../actions/actions.browser.ts";
import type { DisputeState } from "./disputes.browser.ts";
import type { Why } from "./find.browser.ts";
import type { Whose } from "./plays.browser.ts";

export { default as PaymentPage } from "../money/PaymentPage.svelte";

/** One payment, in cents. */
export interface PaymentView {
  id: string;
  /** Coinflow's own number for it. */
  number: string;
  at: string;
  /** An extra's name and its game's, or null for a membership. */
  thing: string | null;
  game: string | null;
  cents: number;
  tax: number;
  fee: number;
  ruken: number;
  /** What a studio got of it: its own extra's part, or the part for bringing the member. Null when no studio did. `month` is the statement it is on. */
  studio: { id: string; name: string | null; cents: number; month: string } | null;
  /** What the makers' pool got. Null for an extra. */
  pool: number | null;
  /** It is put aside until the last day of a long membership. */
  aside: boolean;
  /** When it went back, and what came off the studio's statement of `month`. */
  back: { kind: "refund" | "dispute"; at: string; month: string; studio: number } | null;
  dispute: { id: string; state: DisputeState; by: string } | null;
  /** Who paid. Null when they left. The name is here only when there is a dispute, and the id only for someone who may open that account then. Otherwise the name stays behind a why. */
  buyer: { id: string | null; name: string | null } | null;
  /** Whether this person may open someone's account, and pick "The law" as a why. */
  opens: boolean;
  law: boolean;
}

/** Says why, and answers who paid or what stopped it. */
export async function whoPaidIt(
  payment: string,
  why: Why,
  { shell, failed }: StaffWords,
): Promise<Whose | { says: string }> {
  try {
    const response = await send("/api/staff/money/payments/" + payment, { method: "POST", body: { why } }, ((
      url,
      init,
    ) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    if (response.ok) return (await response.json()) as Whose;
    return { says: response.status === 429 ? shell.limited : response.status === 404 ? shell.changed : failed };
  } catch {
    return { says: failed };
  }
}
