// A person's decision on something a check held. Staff calls these from its queue; nothing here imports staff.
import { captureException } from "@sentry/sveltekit";
import type { FileStore } from "../../lib/files/store.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { Decider } from "../actions/actions.ts";
import { isAi, lockEnds, returning, settleCases, type AiLock, type LockRoom } from "../childsafety/childsafety.ts";
import type { HeldResult, RefusalReason } from "./ports.ts";
import {
  decideMedia,
  forgetPictures,
  lockMedia,
  mediaAccess as accessByCheck,
  pictureNow,
  pressOn,
  reportMedia,
  returnMedia,
  takenPictures,
  waitingPicture,
  type SeenPicture,
} from "./repository.ts";

/** Lets a waiting picture, banner or link show. Anything but `done` changed nothing. */
export function showHeld(id: string, by: Decider, files: FileStore, clock: Clock = systemClock) {
  return decide(id, by, null, files, clock);
}

/** Keeps it out and tells its owner why. Anything but `done` changed nothing. */
export function refuseHeld(
  id: string,
  reason: RefusalReason,
  by: Decider,
  files: FileStore,
  clock: Clock = systemClock,
) {
  return decide(id, by, reason, files, clock);
}

/**
 * Locks a person's photo or banner that could harm a child, up or waiting, and moves its file where nobody is served it. Our AI
 * may do it as a person does, and a wrong one goes to Held the same way. `room` is where it was pressed. `done` is locked, moved
 * or not: a move that fails is finished later. Anything else changed nothing.
 */
export async function lockPicture(
  seen: SeenPicture,
  by: Decider | AiLock,
  room: LockRoom,
  files: FileStore,
  clock: Pick<Clock, "epochMs"> = systemClock,
): Promise<HeldResult> {
  // A row comes before its file, so one can wait with nothing to lock. A store that can't say never stops the lock.
  if (!(await files.head(seen.key).catch(() => true))) {
    if (!isAi(by) && !(await pressOn(by, seen.ownerId))) return "own";
    return (await pictureNow(seen)).isThere ? "no_file" : "gone";
  }
  const locked = await lockMedia(seen, by, room, clock);
  if (locked.result === "done") await settleCases(files, locked.caseId);
  return locked.result;
}

/** Locks one that Held shows, by its check: it waits there, or it is up and our AI asked about it. */
export async function lockHeld(id: string, by: Decider, files: FileStore, clock?: Clock): Promise<HeldResult> {
  const picture = await waitingPicture(id, true);
  return picture ? lockPicture(picture, by, "held", files, clock) : "gone";
}

/**
 * Puts a picture that was locked by mistake back in Held, for a decision like any other, or leaves it locked when its page is
 * gone. `pageGone` is what the person was shown: when that has changed, so does nothing here. `unseen` is someone who never opened it.
 */
export const returnLocked = (
  caseId: string,
  pageGone: boolean,
  by: Decider,
  files: FileStore,
  clock: Clock = systemClock,
) => returning(caseId, by, () => returnMedia(caseId, pageGone, by, files, clock));

/** Keeps the number of a report the Owner made. After a wrong call it locks the picture again. */
export async function reportLocked(
  caseId: string,
  number: string,
  by: Decider,
  files: FileStore,
  clock: Clock = systemClock,
) {
  const result = await reportMedia(caseId, number, by, clock);
  if (result === "done") await settleCases(files, caseId);
  return result;
}

/**
 * Who may have a photo or banner by its key. A lock beats every other answer, for everyone. It is asked for by the file's own
 * key, never through a page, and after the check, so one that lands meanwhile counts. Once a key was locked, its check is asked
 * again: the first answer can be from before a wrong call put the check back, when there was none and the picture looked public.
 */
export async function mediaAccess(
  key: string,
  viewerId: string | readonly string[] | null,
  isStaffSession: boolean,
): ReturnType<typeof accessByCheck> {
  const access = await accessByCheck(key, viewerId, isStaffSession);
  if (!access) return null;
  const ends = await lockEnds(key);
  if (ends.includes(null)) return null;
  return ends.length ? accessByCheck(key, viewerId, isStaffSession, true) : access;
}

/** Deletes what its owner took away while our AI looked at it, once that look is over: one, by its check, or each that is left. */
export async function dropTaken(files: FileStore, now: Date, id?: string): Promise<void> {
  for (const picture of await takenPictures(now, id)) {
    try {
      await files.delete(picture.key);
      await forgetPictures([picture]);
    } catch {
      captureException(new Error("A picture that was taken away isn't deleted yet"));
    }
  }
}

async function decide(
  id: string,
  by: Decider,
  reason: RefusalReason | null,
  files: FileStore,
  clock: Clock,
): Promise<HeldResult> {
  // A picture's row comes before its file, and the old picture must not go for one that isn't there.
  const picture = reason ? null : await waitingPicture(id);
  if (picture && !(await files.head(picture.key))) return (await pressOn(by, picture.ownerId)) ? "no_file" : "own";
  const { result, unused } = await decideMedia(id, by, reason, clock);
  // The decision is committed by now, so a file still on a page is never deleted.
  // One that can't be deleted never makes the decision look undone. A picture that wasn't up keeps its row, so it stays
  // private.
  for (const file of unused) {
    try {
      await files.delete(file.key);
      await forgetPictures([file]);
    } catch (cause) {
      captureException(cause);
    }
  }
  return result;
}
