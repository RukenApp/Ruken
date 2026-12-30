import type { CaseRow, SafetyCase } from "../../childsafety/childsafety.browser.ts";
import type { Back } from "../../looks/looks.browser.ts";
import type { LabelKind, PostKind } from "../views.ts";
import type { Standing } from "./safety.browser.ts";

export { default as ChildSafety } from "../ChildSafety.svelte";
export { default as ChildSafetyCase } from "../ChildSafetyCase.svelte";
export { default as PutUpPictures } from "../PutUpPictures.svelte";

export interface CaseList {
  now: number;
  rows: CaseRow[];
}
/** Whether someone may lock what an account put on Ruken: not at all, or as the Owner, who reports it themselves. */
export type MayLock = "yes" | "owner" | null;
/** A photo or banner on a person's page now. */
export interface PutUp {
  kind: "photo" | "banner";
  key: string;
}
/**
 * `standing` is how the account stands now, or null once it was deleted. `post` is what a case about words is about, and what
 * "not harm" would do to it: it shows again, it stays hidden for another reason, it was changed and stays as it is, it says these
 * words again and stays up, or it was deleted and is only `kept` here.
 */
export type CaseView = SafetyCase & {
  destination?: "shown" | "sent_back" | "taken_down" | "deleted" | "ended";
  now: number;
  standing: Standing | null;
  post: { kind: PostKind | LabelKind | "message"; back: Back } | null;
};
/** The national tip line. Ruken sends it nothing. */
export const TIP_LINE = { address: "https://report.cybertip.org/", phone: "1-800-843-5678" };
/** What the tip line gives back: numbers today, and letters or dashes in case that changes. */
export const REPORT_NUMBER = /^(?=.*\d)[A-Za-z\d-]{4,40}$/;
