// The rule for a new picture, banner or link before anyone but its owner sees it (staff spec, section 5.1): only a check
// that says `fine` shows it. Anything else holds it for a person. The rows are in repository.ts.
import type { LinkChecker } from "../../lib/server/link-check.ts";
import type { Looker } from "../../lib/server/looker.ts";
import type { PictureChecker } from "../../lib/server/picture-check.ts";
import type { HeldBack, PictureChecks, RefusalReason } from "./ports.ts";

/** `looker` is asked nothing here. It only says whether anything looks at what people write. */
export type Checkers = { pictures: PictureChecker; links: LinkChecker; looker?: Pick<Looker, "name"> };
export type CheckState = "checking" | "shown" | "held" | "refused";

/** The two states a person can still decide. A request that died leaves `checking`, which reads as held. */
export const WAITING = ["checking", "held"] as const satisfies readonly CheckState[];

export const REFUSAL_REASONS = [
  "sexual",
  "violence",
  "hateful",
  "copied",
  "unsafe",
  "scam",
  "other",
] as const satisfies readonly RefusalReason[];
export const refusalReason = (code: string | null): RefusalReason =>
  REFUSAL_REASONS.find(reason => reason === code) ?? "other";

/** What its owner is told. Something with no check shows, as everything did before there were checks. */
export function heldBack(check: { state: CheckState; why: string | null } | undefined): HeldBack | null {
  if (!check || check.state === "shown") return null;
  return check.state === "refused" ? { state: "refused", reason: refusalReason(check.why) } : { state: "held" };
}

type Fresh = { check: HeldBack; key: string } | null;

/** The pictures as their owner sees them: the new one while it is being checked, and what became of one that isn't up. */
export function ownPictures(
  up: { photo: string | null; banner: string | null },
  fresh: { photo: Fresh; banner: Fresh },
) {
  const seen = (kind: "photo" | "banner") =>
    fresh[kind]?.check.state === "held" ? "/media/" + fresh[kind].key : up[kind];
  const checks: PictureChecks = { photo: fresh.photo?.check ?? null, banner: fresh.banner?.check ?? null };
  return { photo: seen("photo"), banner: seen("banner"), checks };
}
