// A person's decision on something a check held. Staff calls these from its queue; nothing here imports staff.
import { captureException } from "@sentry/sveltekit";
import type { FileStore } from "../../lib/files/store.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { Press } from "../record/record.ts";
import type { HeldResult, RefusalReason } from "./ports.ts";
import { decideMedia, forgetPictures, waitingPicture } from "./repository.ts";

/** Lets a waiting picture, banner or link show. Anything but `done` changed nothing. */
export function showHeld(id: string, press: Press, files: FileStore, clock: Clock = systemClock) {
  return decide(id, press, null, files, clock);
}

/** Keeps it out and tells its owner why. Anything but `done` changed nothing. */
export function refuseHeld(id: string, reason: RefusalReason, press: Press, files: FileStore, clock: Clock = systemClock) {
  return decide(id, press, reason, files, clock);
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
