import { captureException } from "@sentry/sveltekit";
import type { FileStore } from "../../lib/files/store.ts";
import { clearCase, mendReturn, safetyRows, settleCase } from "./repository.ts";

export type * from "./ports.ts";
export { closeCase, everLocked, lastLock, lockedAmong, lockEnds, MOVING, openCase, reportCase, safetyRows, startReturn, uploaderOf } from "./repository.ts";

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
 * does it, never a press or an opened case.
 */
export async function clearCases(files: FileStore) {
  const rows = safetyRows();
  for (const id of [...await rows.halfCleared(), ...await rows.due()]) {
    try {
      await clearCase(id, files);
    } catch { captureException(new Error("A wrong call isn't cleared")); }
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
