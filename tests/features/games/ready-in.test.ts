import { expect, it } from "bun:test";
import { knownKbps, readyIn } from "../../../src/features/games/ready-in.ts";
import { words } from "../../../src/lib/words/gamepage/en.ts";

const FLOOR_FIFTY = 88_000_000;
const say = (bytes: number, kbps: number | null) => readyIn(bytes, kbps, "en", words);

it.each([
  ["a measured speed over a reported one", 17600, 5, 17600],
  ["a reported speed when nothing is measured", null, 5, 5000],
  ["the fastest report that can only be a measurement", null, 8.95, 8950],
  ["nothing from Chromium's answer when it has no measurement", null, 10, null],
  ["nothing from that answer less its noise", null, 9, null],
  ["nothing from a report of 0", null, 0, null],
  ["nothing where the browser reports nothing", null, undefined, null],
] as const)("takes %s", (_name, measured, reported, expected) => expect(knownKbps(measured, reported)).toBe(expected));

it("gives a rough time on a known speed", () => {
  expect(say(FLOOR_FIFTY, 17600)).toMatchObject({ timed: true, shown: "About 40 sec", spoken: "About 40 seconds" });
  expect(say(FLOOR_FIFTY, 5000)).toMatchObject({ timed: true, shown: "About 2 min", spoken: "About 2 minutes" });
});

it("gives the size and no time when the speed isn't known", () => {
  expect(say(FLOOR_FIFTY, null)).toMatchObject({ timed: false, shown: "88 MB", spoken: "88 megabytes" });
});

it("says something sensible for tiny and huge games", () => {
  expect(say(300, 5000)).toMatchObject({ shown: "About 1 sec", spoken: "About 1 second" });
  expect(say(300, null)).toMatchObject({ shown: "Under 1 MB", spoken: "Under 1 megabyte" });
  expect(say(1_000_000, null)?.shown).toBe("1 MB");
  expect(say(500_000_000, 17600)?.shown).toBe("About 4 min");
  expect(say(500_000_000, 100)?.shown).toBe("About 11 hr");
  expect(say(500_000_000, null)?.shown).toBe("500 MB");
  expect(say(0, 17600)).toBeNull();
  expect(say(0, null)).toBeNull();
});

// 125 bytes at 1 kbit/s take a second.
it.each([
  [9.4, "About 9 sec"], [9.6, "About 10 sec"], [71, "About 70 sec"], [89, "About 90 sec"],
  [90, "About 2 min"], [5399, "About 90 min"], [5400, "About 2 hr"],
] as const)("rounds %d seconds to %s", (seconds, expected) => expect(say(seconds * 125, 1)?.shown).toBe(expected));
