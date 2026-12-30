import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";
import { clipLength } from "../src/features/games/clip-length.ts";

const STORIES = "src/stories";

/** The width in an MP4's picture track: its `avc1` box holds it 28 bytes in. */
function widthOf(file: string): number {
  const bytes = readFileSync(file);
  const box = bytes.indexOf("avc1", bytes.indexOf("stsd"));
  expect(box, file).toBeGreaterThan(0);
  return bytes.readUInt16BE(box + 28);
}

// WebKit on Linux, where CI runs the stories, now and then crashes as it starts a clip whose width doesn't divide by 16:
// GStreamer rounds the width up and then trips over the difference (gitlab.freedesktop.org/gstreamer/gstreamer/-/issues/2925).
it("plays only clips in stories that Linux WebKit can start without crashing", () => {
  const clips = new Set(
    [...new Glob("**/*.{svelte,ts}").scanSync(STORIES)].flatMap(file =>
      [...readFileSync(join(STORIES, file), "utf8").matchAll(/from "\.\/(clips\/[^"]+\.mp4)"/g)].map(
        ([, clip]) => clip!,
      ),
    ),
  );
  expect(clips.size).toBeGreaterThan(0);
  expect([...clips].filter(clip => widthOf(join(STORIES, clip)) % 16 !== 0)).toEqual([]);
});

// The feed of a preview and of the journeys plays these. WebKit on Linux also freezes on a clip of 3 seconds as it starts over
// (docs/superpowers/flaky/2026-12-29-feed-clip-webkit.md), and 15 is the least a maker's clip may be.
it("streams only sample clips that Linux WebKit can start and play again", () => {
  const ladder = join(STORIES, "clips/ladder"),
    clips = [...new Glob("*/*.mp4").scanSync(ladder)].map(clip => join(ladder, clip));
  expect(clips).toHaveLength(4);
  expect(clips.filter(clip => widthOf(clip) % 16 !== 0 || clipLength(readFileSync(clip))!.durationMs < 15_000)).toEqual(
    [],
  );
});
