import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { Decider } from "../actions/actions.ts";
import { keepTaken } from "./move.ts";
import type { AiLock, Taken } from "./ports.ts";
import { clearCase, isCopy, mendReturn, openTaken, reportFromGame, returnToGame, safetyRows, settleCase, startReturn } from "./repository.ts";

export type * from "./ports.ts";
export { keepWords, TAKEN } from "./move.ts";
export { closeCase, closeWords, copiesOf, everLocked, holdPage, isAi, isGameFile, isLocked, lastLock, lockedAmong, lockedPost, lockedWriter, lockEnds, lockFanClip, lockGameFile, lockWords, MOVING, newId, openCase, postsNotHeld, reportCase, reportedToo, safetyRows, uploaderOf, wasTaken, wordsLocked } from "./repository.ts";

/**
 * Finishes the move of one case's file, or of every one that isn't finished. A move that fails is only tried again later: the
 * file is locked and unserved without it. What went wrong stays out of the error, which could hold a key.
 */
export async function settleCases(files: FileStore, only?: string) {
  for (const id of only ? [only] : await safetyRows().unsettled()) {
    try {
      await settleCase(id, files);
    } catch { captureException(new Error("The move of a locked file isn't finished")); }
  }
}

/**
 * Opens a case about what its owner took away before our AI could lock it, so nothing they do in time keeps it from the Owner. `sent` is
 * what our AI was sent of it. `known` is one that has a case, and `back` one that is in its game again, to be locked as any other.
 */
export async function lockTaken(taken: Taken, by: AiLock, sent: readonly Uint8Array[], files: FileStore, clock: Pick<Clock, "epochMs"> = systemClock): Promise<"done" | "known" | "back"> {
  const copy = await keepTaken(files, taken, sent), { result, caseId } = await openTaken(taken, by, copy, clock);
  if (caseId) await settleCases(files, caseId);
  else if (copy && !await isCopy(copy)) await files.delete(copy);
  return result;
}

/**
 * Answers that a file isn't harm. That it is on the move is written down first, in a commit of its own (`startReturn`), and once more
 * each time the answer comes to `again`.
 */
export async function returning<Result extends string>(caseId: string, by: Decider, answer: () => Promise<Result | "again">) {
  for (;;) {
    const start = await startReturn(caseId, by);
    if (start !== "done") return start;
    const result = await answer();
    if (result !== "again") return result as Exclude<Result, "again">;
  }
}
/** The same for a game's clip or picture, which goes back into its game. */
export const returnGameFile = (caseId: string, gone: boolean, by: Decider, files: FileStore, clock = systemClock) =>
  returning(caseId, by, () => returnToGame(caseId, gone, by, files, clock));
/** Keeps the number of a report the Owner made about a game's file. After a wrong call it is locked again. */
export async function reportGameFile(caseId: string, number: string, by: Decider, files: FileStore, clock = systemClock) {
  const result = await reportFromGame(caseId, number, by, clock);
  if (result === "done") await settleCases(files, caseId);
  return result;
}

/** Puts back each picture that went back after a wrong call and isn't there any more, while the case still has a copy of it. */
export async function mendReturns(files: FileStore) {
  for (const { id, key } of await safetyRows().returned()) {
    try {
      if (!await files.head(key)) await mendReturn(id, files);
    } catch { captureException(new Error("A picture that went back may be missing")); }
  }
}

/**
 * Clears the wrong calls whose 7 days are over, some at a time, once those that stopped halfway are finished. The hourly job alone
 * does it, never a press or an opened case. When it can't tell which are due, it leaves them for the next run.
 */
export async function clearCases(files: FileStore) {
  const rows = safetyRows(), clear = async (ids: string[]) => {
    for (const id of ids) {
      try {
        await clearCase(id, files);
      } catch { captureException(new Error("A wrong call isn't cleared")); }
    }
  };
  await clear(await rows.halfCleared());
  let due: string[] = [];
  try {
    due = await rows.due();
  } catch { captureException(new Error("The wrong calls that are due aren't known")); }
  await clear(due);
}

/** The file, from the first of these keys that has one. */
export async function lockedFile(files: FileStore, places: readonly string[]) {
  for (const key of places) {
    const found = await files.get(key);
    if (found) return { key, body: found.body };
  }
  return null;
}
