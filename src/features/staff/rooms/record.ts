import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import type { Decider, Own } from "../../actions/actions.ts";
import type { Access } from "./shell.ts";

/** Who pressed, for the line. The feature that decides marks it done alone when the case was the person's own. */
export const pressOf = ({ staff }: Pick<Access, "staff">): Decider => ({ actorId: staff.userId, job: staff.job, doneAlone: false, solo: staff.solo });
/** Why a page has no buttons for this person, or null when they may decide. The press asks again. */
export const ownFor = ({ staff }: Pick<Access, "staff">, own: Own): Own => staff.solo ? null : own;

/** The answer to one press too many, or null while there is room. For the presses that carry no key, which would count them. */
export async function tooMany({ checks, userId }: Pick<Access, "checks" | "userId">) {
  const limit = await checks.limit(userId);
  return limit.allowed ? null : Response.json({ says: pickStaffWords("en").shell.limited },
    { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
}
