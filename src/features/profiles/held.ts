// A person's decision on something a check held. Staff calls these from its queue; nothing here imports staff.
import type { FileStore } from "../../lib/files/store.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { Press } from "../record/record.ts";
import type { RefusalReason } from "./ports.ts";
import { decideMedia } from "./repository.ts";

/** Lets a waiting picture, banner or link show. False when it is no longer waiting, and then nothing changed. */
export function showHeld(id: string, press: Press, files: FileStore, clock: Clock = systemClock) {
  return decide(id, press, null, files, clock);
}

/** Keeps it out and tells its owner why. False when it is no longer waiting, and then nothing changed. */
export function refuseHeld(id: string, reason: RefusalReason, press: Press, files: FileStore, clock: Clock = systemClock) {
  return decide(id, press, reason, files, clock);
}

async function decide(id: string, press: Press, reason: RefusalReason | null, files: FileStore, clock: Clock) {
  const decided = await decideMedia(id, press, reason, clock);
  // The decision is committed by now, so a file still on a page is never deleted.
  if (decided?.unused) await files.delete(decided.unused);
  return !!decided;
}
