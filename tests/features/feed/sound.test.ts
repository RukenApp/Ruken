import { expect, it } from "bun:test";
import { get } from "svelte/store";
import { createSound } from "../../../src/features/feed/sound.ts";
import { playClip } from "../../../src/lib/machines/player.ts";

it("starts quiet, cues on playing, and changes the active element inside the tap", () => {
  const sound = createSound();
  const first = { muted: true };
  expect(get(sound)).toEqual({ muted: true, cue: false });
  sound.playing();
  expect(get(sound).cue).toBe(true);
  sound.tap(first);
  expect(first.muted).toBe(false);
  expect(get(sound)).toEqual({ muted: false, cue: false });
  sound.leave();
  const next = { muted: !sound.soundWanted() };
  expect(next.muted).toBe(false);
  sound.tap(next);
  sound.playing();
  expect(next.muted).toBe(true);
  expect(get(sound)).toEqual({ muted: true, cue: false });
  sound.tap(next);
  expect(createSound().soundWanted()).toBe(false);
});

it("leaving before playback dismisses the cue for the rest of the visit", () => {
  const sound = createSound();
  sound.leave();
  sound.playing();
  expect(get(sound).cue).toBe(false);
});

it("retries a refused audible start muted and turns the speaker off", async () => {
  const sound = createSound();
  sound.keepSound(true);
  const starts: boolean[] = [];
  const next = {
    muted: !sound.soundWanted(),
    async play() {
      starts.push(this.muted);
      if (!this.muted) throw new DOMException("Denied", "NotAllowedError");
    },
  };
  await playClip(
    next,
    () => true,
    () => sound.keepSound(false),
  );
  sound.playing();
  expect(starts).toEqual([false, true]);
  expect(get(sound)).toEqual({ muted: true, cue: false });
});

it("a late refusal from a departed clip cannot silence the new one", async () => {
  const sound = createSound();
  sound.keepSound(true);
  await playClip(
    { muted: false, play: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) },
    () => false,
    () => sound.keepSound(false),
  );
  expect(sound.soundWanted()).toBe(true);
});
