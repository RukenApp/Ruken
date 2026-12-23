// The rule for a new picture, banner or link before anyone but its owner sees it (staff spec, section 5.1): only a check
// that says `fine` shows it. Anything else holds it for a person. The rows are in repository.ts.
import { realClock, type Clock } from "../../lib/machines/budget.ts";
import type { LinkChecker } from "../../lib/server/link-check.ts";
import type { Finding, PictureChecker } from "../../lib/server/picture-check.ts";
import type { HeldBack, PictureChecks, RefusalReason } from "./ports.ts";

export type Checkers = { pictures: PictureChecker; links: LinkChecker };
export type CheckState = "checking" | "shown" | "held" | "refused";

/** The two states a person can still decide. A request that died leaves `checking`, which reads as held. */
export const WAITING = ["checking", "held"] as const satisfies readonly CheckState[];

export const REFUSAL_REASONS = ["sexual", "violence", "hateful", "copied", "unsafe", "scam", "other"] as const satisfies readonly RefusalReason[];
export const refusalReason = (code: string | null): RefusalReason => REFUSAL_REASONS.find(reason => reason === code) ?? "other";

/** What its owner is told. Something with no check shows, as everything did before there were checks. */
export function heldBack(check: { state: CheckState; why: string | null } | undefined): HeldBack | null {
  if (!check || check.state === "shown") return null;
  return check.state === "refused" ? { state: "refused", reason: refusalReason(check.why) } : { state: "held" };
}

type Fresh = { check: HeldBack; key: string } | null;

/** The pictures as their owner sees them: the new one while it is being checked, and what became of one that isn't up. */
export function ownPictures(up: { photo: string | null; banner: string | null }, fresh: { photo: Fresh; banner: Fresh }) {
  const seen = (kind: "photo" | "banner") => fresh[kind]?.check.state === "held" ? "/media/" + fresh[kind].key : up[kind];
  const checks: PictureChecks = { photo: fresh.photo?.check ?? null, banner: fresh.banner?.check ?? null };
  return { photo: seen("photo"), banner: seen("banner"), checks };
}

export const CHECK_BUDGET_MS = 5_000;
/** `slow` is a check that gave no answer we could use. */
const noAnswer: Finding = { verdict: "unsure", sure: 0, saw: "slow", costMicros: 0 };

/** The most the record keeps of what a check saw, in characters as Postgres counts them. */
export const SAW_MAX = 8_000;
/** What a check saw, as Postgres can keep it: no NUL, no half of a character, and not too long. */
const kept = (saw: string) => [...saw.replaceAll("\0", "")].slice(0, SAW_MAX).join("").toWellFormed();

/** Asks a check, and never fails: a throw, no answer in time, or an answer of the wrong shape is `unsure`. */
export async function askCheck(check: () => Promise<Finding>, clock: Clock = realClock): Promise<Finding> {
  let timer: unknown;
  const late = new Promise<Finding>(resolve => { timer = clock.setTimeout(() => resolve(noAnswer), CHECK_BUDGET_MS); });
  try {
    const found = await Promise.race([check(), late]);
    const { verdict, sure, saw, costMicros } = found;
    const sound = ["fine", "no", "unsure"].includes(verdict) && Number.isInteger(sure) && sure >= 0 && sure <= 100 &&
      Number.isSafeInteger(costMicros) && costMicros >= 0 && typeof saw === "string";
    return sound ? { verdict, sure, saw: kept(saw), costMicros } : noAnswer;
  } catch {
    return noAnswer;
  } finally {
    clock.clearTimeout(timer);
  }
}
