import type { CaseRow, SafetyCase } from "../../childsafety/childsafety.browser.ts";
import type { Standing } from "./safety.browser.ts";

export { default as ChildSafety } from "../ChildSafety.svelte";
export { default as ChildSafetyCase } from "../ChildSafetyCase.svelte";
export { default as PutUpPictures } from "../PutUpPictures.svelte";

export interface CaseList { now: number; rows: CaseRow[] }
/** A photo or banner on a person's page now. */
export interface PutUp { kind: "photo" | "banner"; key: string }
/** `standing` is how the account stands now, or null once it was deleted. */
export type CaseView = SafetyCase & { now: number; standing: Standing | null };
/** The national tip line. Ruken sends it nothing. */
export const TIP_LINE = { address: "https://report.cybertip.org/", phone: "1-800-843-5678" };
/** What the tip line gives back: numbers today, and letters or dashes in case that changes. */
export const REPORT_NUMBER = /^(?=.*\d)[A-Za-z\d-]{4,40}$/;
