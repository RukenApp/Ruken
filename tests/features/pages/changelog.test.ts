import { expect, it } from "bun:test";
import { changes, days, dayText, OLD_POSTS, OPENED } from "../../../src/features/pages/changelog/changes.ts";
import { HIDDEN } from "../../../src/lib/hidden.ts";
import { words } from "../../../src/lib/words/changelog/en.ts";
import { ids, match } from "../../../src/params/story.ts";

it("lists each change once, the newest day first, and has words for each", () => {
  const dates = changes.map(({ on }) => on);
  expect(dates).toEqual(dates.toSorted().reverse());
  expect(new Set(changes.map(({ id }) => id)).size).toBe(changes.length);
  expect(changes.map(({ id }) => id as string).toSorted()).toEqual(Object.keys(words.changes).toSorted());
  expect(days.flatMap(day => day.changes)).toEqual([...changes]);
  expect(new Set(days.map(({ on }) => on)).size).toBe(days.length);
  expect(changes.find(({ id }) => id === "open")!.on).toBe(OPENED);
});

it("writes a day the same wherever its reader is", () => {
  expect(dayText("2026-12-21", "en")).toBe("December 21, 2026");
  expect(dayText("2026-12-21", "fr")).toBe("21 décembre 2026");
});

it("leads each post of the old News page to a change that is there", () => {
  expect(Object.keys(OLD_POSTS).toSorted()).toEqual([...ids].toSorted());
  for (const id of ids) expect(changes.some(change => change.id === OLD_POSTS[id])).toBe(true);
  for (const other of ["", "Open", "opens", "staff"]) expect(match(other)).toBe(false);
});

// A feature that comes back takes its line out of here, and may then be told about.
it("says nothing about what ruken.io hides", () => {
  // Only what people read: the names of the changes in the code say nothing to anyone.
  const said = JSON.stringify(Object.values(words.changes).flatMap(({ title, line }) => [title, line]));
  const hidden = {
    help: /question to a maker|private message/i,
    talks: /\btalks?\b/i,
    reviews: /review/i,
    friends: /friend/i,
    reposts: /repost/i,
    taste: /more or less like/i,
    pictures: /photo|picture|your banner/i,
    early: /wishlist|playtest/i,
    store: /membership|achievement|season pass|\$\d/i,
    apps: /\bapps?\b/i,
    unreal: /unreal/i,
    phone: /texts? you|by text/i,
    adults: /\bfaces?\b|games? (made )?for (adults|people 18)/i,
    waiting: /tell me when|your country/i,
  } satisfies Record<keyof typeof HIDDEN, RegExp>;
  for (const [what, line] of Object.entries(hidden))
    if (HIDDEN[what as keyof typeof HIDDEN]) expect(said, what).not.toMatch(line);
});

it("writes the first of a month the French way", () => {
  expect(dayText("2027-01-01", "fr")).toBe("1er janvier 2027");
  expect(dayText("2027-01-11", "fr")).toBe("11 janvier 2027");
  expect(dayText("2027-01-01", "en")).toBe("January 1, 2027");
});
