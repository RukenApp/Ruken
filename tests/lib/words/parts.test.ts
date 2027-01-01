import { expect, it } from "bun:test";
import { foldersAt, FRAME, PARTS } from "../../../src/lib/words/parts.ts";
import { wordsReached } from "../../support/words-reached.ts";

const reached = wordsReached();
const sorted = (folders: string) => folders.split(" ").sort();

it("the frame brings the words it can say", () => {
  expect(sorted(FRAME)).toEqual(reached.frame);
});

it("each part of the site brings the words its pages can say, and no others", () => {
  expect(Object.fromEntries(Object.entries(PARTS).map(([part, folders]) => [part, sorted(folders)]))).toEqual(
    reached.parts,
  );
});

it("finds a page's part by its address", () => {
  expect(foldersAt("/")).toContain("public");
  expect(foldersAt("/feed/followed")).toContain("gamepage");
  expect(foldersAt("/feed")).not.toContain("maker");
  expect(foldersAt("/@ruken")).toContain("profiles");
  // An address with no part of its own brings every language file.
  expect(foldersAt("/no-such-page")).toBeNull();
});
