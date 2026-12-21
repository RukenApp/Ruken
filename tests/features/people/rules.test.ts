import { expect, it } from "bun:test";
import { hidden, LIMIT_PER_KIND, readLimit } from "../../../src/features/people/rules.ts";
import { pickPeopleWords } from "../../../src/lib/words/people/index.ts";
import { RESERVED_HANDLES } from "../../../src/features/profiles/handle.ts";
import { RESERVED_GAME_SLUGS } from "../../../src/features/games/fields.ts";

it("accepts just one boolean on switch", () => {
  expect(LIMIT_PER_KIND).toBe(1000);
  for (const on of [true, false]) expect(readLimit({ on })).toEqual({ on });
  for (const body of [{ on: true, id: 1 }, { on: "true" }, {}, [], null, false]) expect(readLimit(body)).toBeNull();
});

it("distinguishes the two sides of a block, a mute and a restriction", () => {
  const none = { blocked: false, blockedMe: false, muted: false, restricted: false };
  const block = { ...none, blocked: true };
  expect(hidden(block, "page")).toBe(false);
  expect(hidden(block, "pageContent")).toBe(true);
  expect(hidden({ ...none, blockedMe: true }, "page")).toBe(true);
  expect(hidden(block, "gameSearch")).toBe(true);
  expect(hidden(block, "library")).toBe(false);
  const mute = { ...none, muted: true };
  expect(hidden(mute, "gameSearch")).toBe(false);
  expect(hidden(mute, "feed")).toBe(true);
  expect(hidden(mute, "send")).toBe(false);
  expect(hidden(mute, "yourTurn")).toBe(true);
  const restrict = { ...none, restricted: true };
  expect(hidden(restrict, "post")).toBe(false);
  expect(hidden(restrict, "replyToViewer")).toBe(true);
  expect(hidden(restrict, "activity")).toBe(false);
  expect(hidden({ ...none, restrictedBy: true }, "activity")).toBe(true);
});

it("reserves people for both address types and falls back to English", () => {
  expect(RESERVED_HANDLES.has("people")).toBe(true);
  expect(RESERVED_GAME_SLUGS.has("people")).toBe(true);
  const words = pickPeopleWords("zz");
  expect(words.ask.block("Ada")).toBe("Block Ada?");
  expect(words.list.count(0)).toBe("Nobody");
});
