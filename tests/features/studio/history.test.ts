import { expect, it } from "bun:test";
import { GITHUB, type HistoryRow } from "../../../src/features/games/games.browser.ts";
import {
  changeOf,
  inOrder,
  lineOf,
  roomOf,
  seenOf,
  titleOf,
  typedLines,
} from "../../../src/features/studio/history/told.ts";
import { pickHistoryWords } from "../../../src/lib/words/history/index.ts";
import { pickWords } from "../../../src/lib/words/index.ts";
import { pickMakerWords } from "../../../src/lib/words/maker/index.ts";

const w = pickHistoryWords("en"),
  words = pickWords("en"),
  maker = pickMakerWords("en"),
  now = Date.UTC(2026, 11, 28, 18);
const mia = { name: "Mia", photo: null, me: true },
  leo = { name: "Leo", photo: null, me: false };
const row = (more: Partial<HistoryRow> = {}): HistoryRow => ({
  id: 1,
  at: new Date(now - 7_200_000),
  by: leo,
  helper: null,
  game: { slug: "moss", name: "Moss Run", there: true },
  what: "about",
  subjectId: null,
  subject: null,
  before: "Moss.",
  after: "Windy moss.",
  okBy: null,
  checked: false,
  waits: false,
  undone: false,
  undid: null,
  isUndo: false,
  undo: null,
  ...more,
});
const hat = { name: "Hat", says: "A hat.", kind: "keep", priceCents: 99, lastDay: null, picture: null };

it("says who did what, also when a key or GitHub did it, or whoever did is gone", () => {
  for (const [more, title] of [
    [{}, "Leo changed Moss Run's About"],
    [{ by: mia }, "You changed Moss Run's About"],
    [{ by: null }, "Someone who left the team changed Moss Run's About"],
    [{ by: mia, helper: "Laptop" }, "Your AI helper changed Moss Run's About"],
    [{ helper: "Laptop" }, "Leo's AI helper changed Moss Run's About"],
    [{ helper: GITHUB, what: "sent", before: null, after: { version: 4 } }, "GitHub sent version 1.4 of Moss Run"],
    [{ what: "used", before: { version: 4 }, after: { version: 3 } }, "Leo went back to version 1.3"],
    [{ what: "extra", subject: "Hat", before: hat, after: { ...hat, priceCents: 199 } }, "Leo changed Hat's price"],
    [
      { what: "extra", subject: "Hat", before: hat, after: { ...hat, priceCents: 199, says: "Two." } },
      "Leo changed Hat",
    ],
    [{ what: "extra", subject: "Hat", before: { off: false }, after: { off: true } }, "Leo took Hat out of the store"],
    [{ what: "updates", subject: "Fog", before: null, after: {} }, 'Leo wrote the update "Fog"'],
    [{ what: "state", before: "live", after: "thrown_away" }, "Leo deleted Moss Run"],
    [{ what: "banner", before: null, after: false }, "Leo took the banner off Moss Run's page"],
    [{ by: mia, isUndo: true, undid: row() }, "You undid Leo's About change"],
  ] as const)
    expect(titleOf(row(more as Partial<HistoryRow>), w)).toBe(title);
  expect(changeOf(row({ by: null }), w)).toBe("the About change");
});

it("puts a price, a yes, a check and the time under a line", () => {
  expect(lineOf(row({ okBy: mia, checked: true }), now, w, "en")).toBe("You said yes · checked by Ruken · 2 hours ago");
  expect(
    lineOf(
      row({ what: "extra", subject: "Hat", before: hat, after: { ...hat, priceCents: 199 }, waits: true }),
      now,
      w,
      "en",
    ),
  ).toBe("Moss Run · $0.99 → $1.99 · players don't have it yet · 2 hours ago");
  expect(lineOf(row({ helper: "Laptop" }), now, w, "en")).toBe('Using "Laptop" · 2 hours ago');
});

it("shows only what differs, as it was and as it became", () => {
  expect(seenOf(row(), w, words, maker)).toMatchObject([{ before: "Moss.", after: "Windy moss." }]);
  expect(seenOf(row({ what: "extra", before: hat, after: { ...hat, priceCents: 199 } }), w, words, maker)).toEqual([
    { label: "Price", before: "$0.99", after: "$1.99" },
  ]);
  expect(
    seenOf(
      row({ what: "updates", before: null, after: { title: "Fog", body: "New.", picture: null } }),
      w,
      words,
      maker,
    ),
  ).toEqual([
    { label: "Name", before: null, after: "Fog" },
    { label: "Update", before: null, after: "New." },
  ]);
  expect(seenOf(row({ what: "sent", before: null, after: { version: 4 } }), w, words, maker)).toEqual([]);
  // New files from the same place have nothing to show here, and lead to the game's versions.
  const files = row({ what: "files", before: null, after: null });
  expect([seenOf(files, w, words, maker), roomOf(files)]).toEqual([[], "/make/moss/versions"]);
});

it("puts who joined at their own time, and gives a terminal the number of each line", () => {
  const list = {
    rows: [row({ id: 3, undo: "now" }), row({ id: 1, at: new Date(now - 9e7), undone: true })],
    joined: [{ at: new Date(now - 8e7), by: leo, role: "edit" as const }],
    more: null,
  };
  expect(inOrder(list).map(one => one.row?.id ?? "joined")).toEqual([3, "joined", 1]);
  expect(
    typedLines(list, now, w, { owner: "Owner", edit: "Can edit", numbers: "Can see numbers" }, "en"),
  ).toMatchObject([
    { id: 3, undo: true },
    { id: null, title: "Leo joined the team", undo: false },
    { id: 1, undo: false, line: expect.stringMatching(/Undone$/) },
  ]);
});
