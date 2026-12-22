import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import type { Decider, Own } from "../../actions/actions.ts";
import { aloneWith } from "../repository.ts";
import type { Access } from "./shell.ts";

/** Who pressed, for the line. The feature that decides marks it done alone when the case was the person's own. */
export const pressOf = ({ staff, power }: Pick<Access, "staff" | "power">): Decider =>
  ({ actorId: staff.userId, job: staff.job, doneAlone: false, alone: tx => aloneWith(power, staff.userId, tx) });
/** Why a page has no buttons for this person, or null when they may decide. The press asks again. */
export const ownFor = async ({ staff, power }: Pick<Access, "staff" | "power">, own: Own): Promise<Own> =>
  own && await aloneWith(power, staff.userId) ? null : own;

/** The answer to one press too many, or null while there is room. For the presses that carry no key, which would count them. */
export async function tooMany({ checks, userId }: Pick<Access, "checks" | "userId">) {
  const limit = await checks.limit(userId);
  return limit.allowed ? null : Response.json({ says: pickStaffWords("en").shell.limited },
    { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
}
