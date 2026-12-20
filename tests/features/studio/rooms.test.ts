import { expect, it } from "bun:test";
import { GAME_PARTS } from "../../../src/features/checks/checks.browser.ts";
import { editPath, release } from "../../../src/features/studio/rooms.ts";
import { updateForMaker } from "../../../src/features/studio/studio.ts";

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
  expect(updateForMaker(edited)).toEqual({ id: old.id, title: "New", body: "Second", pictureKey: null, tellFollowers: true, waiting: true });
  expect(edited.pictureKey).toBe("old.jpg");
});
