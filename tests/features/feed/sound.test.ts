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

const settled = { seeking: false, readyState: 4, load() {} };

it("retries a refused audible start muted and turns the speaker off", async () => {
  const sound = createSound();
  sound.keepSound(true);
  const starts: boolean[] = [];
  const next = {
    ...settled,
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
    { ...settled, muted: false, play: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) },
    () => false,
    () => sound.keepSound(false),
  );
  expect(sound.soundWanted()).toBe(true);
});

it("starts a clip afresh when its file went in the middle of a jump, and only then", async () => {
  const start = async (seeking: boolean, readyState: number) => {
    const asked: string[] = [];
    await playClip(
      {
        muted: true,
        seeking,
        readyState,
        load: () => void asked.push("load"),
        play: async () => void asked.push("play"),
      },
      () => true,
      () => {},
    );
    return asked;
  };
  expect(await start(true, 0)).toEqual(["load", "play"]);
  // A jump under way ends by itself, and a clip that hasn't loaded yet is on its way.
  expect(await start(true, 4)).toEqual(["play"]);
  expect(await start(false, 0)).toEqual(["play"]);
});
