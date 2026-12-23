import { captureException } from "@sentry/sveltekit";
import type { FileStore } from "../../lib/files/store.ts";
import { safetyRows, settleCase } from "./repository.ts";

export type * from "./ports.ts";
export { closeCase, everLocked, lastLock, lockedAmong, lockEnds, MOVING, openCase, safetyRows, startReturn, uploaderOf } from "./repository.ts";

/**
 * Finishes one case, or every one that isn't finished: the move of its file, and what a wrong call clears. One that
 * fails is only tried again later: the file of a case that stands is locked and unserved without it. What went wrong stays
 * out of the error, which could hold a key.
 */
export async function settleCases(files: FileStore, only?: string) {
  for (const id of only ? [only] : await safetyRows().unsettled()) {
    try {
      await settleCase(id, files);
    } catch { captureException(new Error("The move of a locked file isn't finished")); }
  }
}

/** The file, from the first of these keys that has one. */
export async function lockedFile(files: FileStore, places: readonly string[]) {
  for (const key of places) {
    const found = await files.get(key);
    if (found) return { key, body: found.body };
  }
  return null;
}
