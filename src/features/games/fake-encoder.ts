import { FAN_CLIP } from "../../../cloudflare/encoder/ladder.ts";
import type { ClipEncoder } from "../../lib/server/encoder.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { clipLength } from "./clip-length.ts";
import {
  factsKeyOf,
  isFanClipKey,
  ladderFolderOf,
  ladderSizes,
  lookFolderOf,
  recordLadder,
  type LadderRepository,
} from "./ladders.ts";

const poster = Uint8Array.from(
  atob(
    "/9j/4AAQSkZJRgABAgAAAQABAAD//gAPTGF2YzYzLjEuMTAyAP/bAEMACAQEBAQEBQUFBQUFBgYGBgYGBgYGBgYGBgcHBwgICAcHBwYGBwcICAgICQkJCAgICAkJCgoKDAwLCw4ODhERFP/EAEwAAQEAAAAAAAAAAAAAAAAAAAAHAQEBAAAAAAAAAAAAAAAAAAABBBABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIABAAEAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AJ0AUL//2Q==",
  ),
  c => c.charCodeAt(0),
);

export function fakeEncoder(files: FileStore, repo: LadderRepository): ClipEncoder {
  return {
    async line(key) {
      if (!isFanClipKey(key)) throw new Error("Invalid fan clip");
      if (!(await files.head(factsKeyOf(key)))) await this.stream(key, true);
    },
    async stream(key, look) {
      const original = await files.get(key);
      if (!original) return;
      const bytes = new Uint8Array(await new Response(original.body).arrayBuffer());
      const facts = clipLength(bytes);
      if (!facts) throw new Error("Unreadable preview clip");
      // Only the three sample files can get here outside production. They stand in for a full-length clip.
      const fan = isFanClipKey(key);
      if (fan) facts.durationMs = Math.max(facts.durationMs, FAN_CLIP.leastMs);
      const folder = ladderFolderOf(key);
      const sizes = ladderSizes(facts.width, facts.height);
      for (const size of sizes) await files.put(folder + size + ".mp4", bytes);
      await files.put(folder + "poster.jpg", poster);
      if (look) {
        const count = fan ? Math.ceil(facts.durationMs / 1000) : 1;
        for (let n = 1; n <= count; n++)
          await files.put(lookFolderOf(key) + String(n).padStart(3, "0") + ".jpg", poster);
        // The made-up checker reads its markers from here.
        if (facts.hasAudio) await files.put(lookFolderOf(key) + "sound.m4a", bytes);
      }
      await files.put(
        factsKeyOf(key),
        new TextEncoder().encode(
          JSON.stringify({
            ...facts,
            durationMs: Math.round(facts.durationMs),
            sizes,
            ...(fan && { tries: 1 }),
          }),
        ),
      );
      if (!(await files.head(key))) {
        await files.deleteAll(folder);
        return;
      }
      if (!fan) await recordLadder(repo, files, key);
    },
  };
}
