import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { ownOf, type Decider, type Own, type Whose } from "../../actions/actions.ts";
import type { Power } from "../jobs.ts";
import { aloneWith } from "../repository.ts";
import type { Access } from "./shell.ts";

/** Taking a game down is one press at two addresses, so whoever holds the power of either could do it. */
export const TAKES_DOWN: readonly Power[] = ["to_check", "reports"];

/**
 * Who pressed, for the line. The feature that decides marks it done alone when the case was the person's own. `powers` are the
 * ones that let someone else make this press.
 */
export const pressOf = ({ staff, power }: Pick<Access, "staff" | "power">, powers: readonly Power[] = [power]): Decider =>
  ({ actorId: staff.userId, job: staff.job, doneAlone: false, alone: (whose, tx) => aloneWith(powers, whose, tx) });
/** Why a page has no buttons for this person, or null when they may decide. The press asks again. */
export async function ownFor({ staff, power }: Pick<Access, "staff" | "power">, whose: Whose, powers: readonly Power[] = [power]): Promise<Own> {
  const own = ownOf(whose, staff.userId);
  return own && await aloneWith(powers, whose) ? null : own;
}

/** The line about `Take it down` for someone who has the other buttons of a game. */
export const restOf = (down: Own) => down && (down === "yours" ? "down_yours" as const : "down_reported" as const);

/** The answer to one press too many, or null while there is room. For the presses that carry no key, which would count them. */
export async function tooMany({ checks, userId }: Pick<Access, "checks" | "userId">) {
  const limit = await checks.limit(userId);
  return limit.allowed ? null : Response.json({ says: pickStaffWords("en").shell.limited },
    { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
}
