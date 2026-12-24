import type { Clock } from "../../lib/clock.ts";
import { notBuilt } from "./not-built.ts";
import type { SeenPost } from "./ports.ts";
import type { PostReport, Why } from "./states.ts";

// Reports of clips and streams, and what a person answers: section 3.10 of the Slice 10a spec. Unit A9.

/** `answered`: a person has answered theirs, so it can't change. `own`: it is their own post. `many`: too many reports today. */
export const reportPost: (userId: string, seen: SeenPost, said: { reason: PostReport; note: string | null }, clock?: Clock) =>
  Promise<"kept" | "answered" | "own" | "many"> = notBuilt;

/** Locking isn't here: `childsafety` does that, and the route hands it over. */
export type ReportAnswer = { leaveUp: true } | { takeDown: Why } | { putBack: true };
/** `changed`: somebody else answered first. `own`: it is their own post, so another person answers. */
export const answerReport: (staffId: string, postId: string, answer: ReportAnswer, clock?: Clock) =>
  Promise<"done" | "missing" | "changed" | "own"> = notBuilt;
