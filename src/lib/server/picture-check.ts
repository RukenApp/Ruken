// Every new picture and banner is looked at through the PictureChecker before anyone else sees it, never straight
// through a vendor (staff spec, section 5.2). Production hands out `off`, and a new picture shows at once (owner, 2026-12-22).
// Nothing here can cost money: a service that does goes through the Looker, which sets it aside first.
import { createHash } from "node:crypto";
import { realClock, type Clock } from "../machines/budget.ts";

/**
 * What a check answered. `sure` is 0 to 100. `saw` is what decided it: from the adapters here a short code or
 * nothing, never words for a screen. `costMicros` is what the call cost, in millionths of a dollar.
 */
export type Finding = { verdict: "fine" | "no" | "unsure"; sure: number; saw: string; costMicros: number };

export interface PictureChecker {
  readonly name: "off" | "fake";
  /** Ask it through `askCheck`, which reads a throw, or no answer in 5 seconds, as `unsure`. */
  check(picture: { bytes: Uint8Array; contentType: string; kind: "photo" | "banner" }): Promise<Finding>;
}

/** With no picture service, nothing looks at a new picture and it shows at once. People can still report the page. */
export function createOffPictureChecker(): PictureChecker {
  return { name: "off", check: async () => ({ verdict: "fine", sure: 0, saw: "not_checked", costMicros: 0 }) };
}

/** The seeded test pictures, by the SHA-256 of the file (tests/support/pictures). */
const SEEDED = new Map<string, Pick<Finding, "verdict" | "sure" | "saw">>([
  ["6b0191c7b3fe38448766dd781523ca3d45027df159f5948d4e5d20ba1cd157a3", { verdict: "no", sure: 97, saw: "seeded_refused" }],
  ["b6f31890d8e516dc8e73b95dd78d676a5993bf3da514cfa1b1ddd256a313c269", { verdict: "unsure", sure: 40, saw: "seeded_unsure" }],
]);

/** Everything passes but the seeded test pictures. For previews and tests; production never gets it. */
export function createFakePictureChecker(): PictureChecker {
  return {
    name: "fake",
    async check({ bytes }) {
      const seeded = SEEDED.get(createHash("sha256").update(bytes).digest("hex"));
      return { verdict: "fine", sure: 97, saw: "", ...seeded, costMicros: 0 };
    },
  };
}

export const CHECK_BUDGET_MS = 5_000;
/** `slow` is a check that gave no answer we could use. `askCheck` hands back this very one, so a caller can tell. */
export const noAnswer: Finding = { verdict: "unsure", sure: 0, saw: "slow", costMicros: 0 };

/** The most the record keeps of what a check saw, in characters as Postgres counts them. */
export const SAW_MAX = 8_000;
/** What a check saw, as Postgres can keep it: no NUL, no half of a character, and not too long. */
const kept = (saw: string) => [...saw.replaceAll("\0", "")].slice(0, SAW_MAX).join("").toWellFormed();

/** Asks a check, and never fails: a throw, no answer in time, or an answer of the wrong shape is `unsure`. */
export async function askCheck(check: () => Promise<Finding>, clock: Clock = realClock): Promise<Finding> {
  let timer: unknown;
  const late = new Promise<null>(resolve => { timer = clock.setTimeout(() => resolve(null), CHECK_BUDGET_MS); });
  try {
    const found = await Promise.race([check(), late]);
    if (!found) return noAnswer;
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
