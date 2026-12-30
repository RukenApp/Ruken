import { expect, it } from "bun:test";
import { systemClock } from "../../../src/lib/clock.ts";
import { GAME_PARTS } from "../../../src/features/checks/checks.browser.ts";
import { editPath, release } from "../../../src/features/studio/rooms.ts";
import { gameRows, updateForMaker } from "../../../src/features/studio/studio.ts";

it("opens the editor for every review part and keeps the route back to Check", () => {
  for (const part of GAME_PARTS) expect(editPath("frog", part)).not.toContain("undefined");
  expect(editPath("frog", "plays_on")).toBe("/make/frog/facts?onechange");
  expect(editPath("frog", "other_websites", "check")).toBe("/make/frog/files?onechange&check");
  expect(editPath("frog", "page_look")).toBe("/g/frog?edit=1");
  expect(editPath("frog", "updates")).toBe("/make/frog/page");
  expect(release(new Date("2027-01-30T18:00:00Z"), "en-GB")).toContain("12:00 Central Time");
});

it("shows the maker's edited words and a removed picture while the original stays published", () => {
  const old = { id: "pond", title: "Old", body: "First", pictureKey: "old.jpg", waiting: false };
  const edited = { ...old, tellFollowers: true, heldTitle: "New", heldBody: "Second", heldPictureKey: null };
  expect(updateForMaker(edited)).toEqual({
    id: old.id,
    title: "New",
    body: "Second",
    pictureKey: null,
    tellFollowers: true,
    waiting: true,
  });
  expect(edited.pictureKey).toBe("old.jpg");
});

it("gives each game of the list its picture and what its line of news needs", () => {
  const now = Date.parse("2027-01-01T12:00:00Z"),
    clock = { ...systemClock, epochMs: () => now };
  const game = {
    id: "a",
    slug: "frog",
    name: "Frog",
    poster: "/media/a/poster.jpg",
    state: "live",
    releasedAt: null,
    pendingSince: null,
    toFix: [],
  };
  const row = (change: object, week = { played: 1240, wished: null as number | null }) =>
    gameRows([{ ...game, ...change } as never], new Map([["a", week]]), clock)[0]!;
  expect(row({})).toMatchObject({ mark: "live", poster: game.poster, people: 1240 });
  expect(row({ releasedAt: new Date(now + 1) }).people).toBeNull();
  expect(row({ state: "taken_off" })).not.toHaveProperty("people");
  expect(row({ state: "waiting", pendingSince: new Date(now - 5000) })).toMatchObject({
    mark: "waiting",
    waited: 5000,
  });
  expect(row({ toFix: ["about", "name"] })).toMatchObject({ mark: "sentBack", fixes: 2 });
  expect(gameRows([game as never])[0]).not.toHaveProperty("people");
});
