import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { encoderOf } from "../games/games.ts";
import { gate } from "./gates.ts";
import { clearUnsent, fanClipsToEncode } from "./posts.ts";
import { expireHeldClips } from "./store/people-look.ts";
import { abandoned, dueChannels, endOldStops, forgetOld, sweepChannel } from "./store/leaving.ts";

/** Check whole upload folders, including old ones left by a failed deletion. No file key outside fan/ is eligible. */
async function clearUploads(files: FileStore) {
  const folders = new Map<string, { id: string; round: number }>();
  for (const key of await files.list("fan/")) {
    const match = /^fan\/([^/]+)\/([1-9]\d{0,8})\//.exec(key);
    if (match) folders.set(match[0], { id: match[1]!, round: Number(match[2]) });
  }
  const listed = [...folders.values()];
  let left = 1000;
  for (let i = 0; i < listed.length && left; i += 1000) {
    for (const { id, round } of await abandoned(listed.slice(i, i + 1000))) {
      try {
        await files.deleteAll(`fan/${id}/${round}/`);
      } catch {
        captureException(new Error("An abandoned fan clip could not be deleted"));
      }
      if (--left === 0) return;
    }
  }
}

/** Closing a gate stops new work on the line. It never stops deletion or recording a finished upload. */
export async function sweepCreators(root: AppRoot, clock: Clock = systemClock): Promise<void> {
  const now = new Date(clock.epochMs());
  await expireHeldClips(now);
  await forgetOld(now);
  await endOldStops(now);
  for (const { id } of await dueChannels(now)) {
    try {
      await sweepChannel(id, now);
    } catch {
      captureException(new Error("A creator channel could not be cleared"));
    }
  }
  await clearUnsent(root.files, clock);
  await clearUploads(root.files);
  const keys = await fanClipsToEncode(root.files, clock);
  if (!keys.length || !gate(root, "uploads", undefined, undefined, clock)) return;
  const encoder = encoderOf(root);
  for (const key of keys) {
    try {
      await encoder.line(key);
    } catch {
      captureException(new Error("A fan clip could not join the encoder line"));
    }
  }
}
