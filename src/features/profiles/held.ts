// A person's decision on something a check held. Staff calls these from its queue; nothing here imports staff.
import { captureException } from "@sentry/sveltekit";
import type { FileStore } from "../../lib/files/store.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { settleCases } from "../childsafety/childsafety.ts";
import type { Press } from "../record/record.ts";
import type { HeldResult, RefusalReason } from "./ports.ts";
import { decideMedia, forgetPictures, lockMedia, mediaAccess as accessByCheck, pictureNow, returnMedia, shutByLock, waitingPicture, type LockRoom, type SeenPicture } from "./repository.ts";

/** Lets a waiting picture, banner or link show. Anything but `done` changed nothing. */
export function showHeld(id: string, press: Press, files: FileStore, clock: Clock = systemClock) {
  return decide(id, press, null, files, clock);
}

/** Keeps it out and tells its owner why. Anything but `done` changed nothing. */
export function refuseHeld(id: string, reason: RefusalReason, press: Press, files: FileStore, clock: Clock = systemClock) {
  return decide(id, press, reason, files, clock);
}

/**
 * Locks a person's photo or banner that could harm a child, up or waiting, and moves its file where nobody is served it.
 * `room` is where it was pressed. `done` is locked, moved or not: a move that fails is finished later. Anything else
 * changed nothing.
 */
export async function lockPicture(seen: SeenPicture, press: Press, room: LockRoom, files: FileStore, clock: Clock = systemClock): Promise<HeldResult> {
  // A row comes before its file, so one can wait with nothing to lock. A store that can't say never stops the lock.
  if (!await files.head(seen.key).catch(() => true)) {
    if (seen.ownerId === press.actorId && !press.doneAlone) return "own";
    return (await pictureNow(seen)).isThere ? "no_file" : "gone";
  }
  const locked = await lockMedia(seen, press, room, clock);
  if (locked.result === "done") await settleCases(files, locked.caseId);
  return locked.result;
}

/** Locks one that waits in Held, by its check. */
export async function lockHeld(id: string, press: Press, files: FileStore, clock?: Clock): Promise<HeldResult> {
  const picture = await waitingPicture(id);
  return picture ? lockPicture(picture, press, "held", files, clock) : "gone";
}

/** Puts a picture that was locked by mistake back in Held, for a decision like any other. */
export async function returnLocked(caseId: string, press: Press, files: FileStore, clock: Clock = systemClock) {
  const result = await returnMedia(caseId, press, files, clock);
  if (result === "back") await settleCases(files, caseId);
  return result;
}

/**
 * Who may have a photo or banner by its key. A lock beats every other answer, for everyone. It is asked for by the file's own
 * key, never through a page, and last, so one that lands meanwhile counts.
 */
export async function mediaAccess(...asked: Parameters<typeof accessByCheck>): ReturnType<typeof accessByCheck> {
  const access = await accessByCheck(...asked);
  return access && await shutByLock(asked[0]) ? null : access;
}

async function decide(id: string, press: Press, reason: RefusalReason | null, files: FileStore, clock: Clock): Promise<HeldResult> {
  // A picture's row comes before its file, and the old picture must not go for one that isn't there.
  const picture = reason ? null : await waitingPicture(id);
  if (picture && !await files.head(picture.key)) return picture.ownerId === press.actorId && !press.doneAlone ? "own" : "no_file";
  const { result, unused } = await decideMedia(id, press, reason, clock);
  // The decision is committed by now, so a file still on a page is never deleted.
  // One that can't be deleted never makes the decision look undone. A picture that wasn't up keeps its row, so it stays
  // private.
  for (const file of unused) {
    try {
      await files.delete(file.key);
      await forgetPictures([file]);
    } catch (cause) { captureException(cause); }
  }
  return result;
}
