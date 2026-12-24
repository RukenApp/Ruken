import type { ClipEncoder } from "../../lib/server/encoder.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { clipLength } from "./clip-length.ts";
import { factsKeyOf, ladderFolderOf, ladderSizes, lookFolderOf, recordLadder, type LadderRepository } from "./ladders.ts";

const poster = Uint8Array.from(atob("/9j/4AAQSkZJRgABAgAAAQABAAD//gAPTGF2YzYzLjEuMTAyAP/bAEMACAQEBAQEBQUFBQUFBgYGBgYGBgYGBgYGBgcHBwgICAcHBwYGBwcICAgICQkJCAgICAkJCgoKDAwLCw4ODhERFP/EAEwAAQEAAAAAAAAAAAAAAAAAAAAHAQEBAAAAAAAAAAAAAAAAAAABBBABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIABAAEAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AJ0AUL//2Q=="), c => c.charCodeAt(0));

export function fakeEncoder(files: FileStore, repo: LadderRepository): ClipEncoder {
  return {
    async stream(key, look) {
      const original = await files.get(key);
      if (!original) return;
      const bytes = new Uint8Array(await new Response(original.body).arrayBuffer());
      const facts = clipLength(bytes);
      if (!facts) throw new Error("Unreadable preview clip");
      const folder = ladderFolderOf(key);
      const sizes = ladderSizes(facts.width, facts.height);
      for (const size of sizes) await files.put(folder + size + ".mp4", bytes);
      await files.put(folder + "poster.jpg", poster);
      if (look) {
        await files.put(lookFolderOf(key) + "001.jpg", poster);
        // The made-up checker reads its markers from here.
        if (facts.hasAudio) await files.put(lookFolderOf(key) + "sound.m4a", bytes);
      }
      await files.put(factsKeyOf(key), new TextEncoder().encode(JSON.stringify({
        ...facts, durationMs: Math.round(facts.durationMs), sizes,
      })));
      if (!await files.head(key)) {
        await files.deleteAll(folder);
        return;
      }
      await recordLadder(repo, files, key);
    },
  };
}
