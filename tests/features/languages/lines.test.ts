import { expect, it } from "bun:test";
import type { GamePage } from "../../../src/features/games/games.browser.ts";
import {
  changedPairs,
  extraIn,
  languageTally,
  leftIn,
  linesOf,
  mostOf,
  pageIn,
  pairsOf,
  sameWords,
  sourcesOf,
  spoken,
  startFrom,
  withLine,
  type DraftLine,
} from "../../../src/features/languages/languages.ts";

const says = {
  about: "Hop.",
  updates: [{ title: "New", body: "More frogs." }],
  achievements: [{ title: "Wet", description: "Hop." }],
  extras: [{ name: "Hats", says: "New" }],
};
const line = (from: string, to: string | null, more: Partial<DraftLine> = {}): DraftLine => ({
  from,
  to,
  by: "maker",
  seen: true,
  ...more,
});

it("asks for each line once, in the order a player meets it", () => {
  expect(sourcesOf(says)).toEqual([
    { from: "Hop.", part: "about" },
    { from: "New", part: "update_title" },
    { from: "More frogs.", part: "update" },
    { from: "Wet", part: "achievement" },
    { from: "Hats", part: "extra" },
  ]);
  expect(sourcesOf({ about: null, updates: [], achievements: [], extras: [{ name: "Hats", says: " " }] })).toEqual([
    { from: "Hats", part: "extra" },
  ]);
  expect(mostOf("achievement")).toBe(60);
});

it("shows what its maker works on, else what players read, and says what is left", () => {
  const sources = sourcesOf(says),
    live = [
      { from: "Hop.", to: "Saute." },
      { from: "Gone", to: "Parti" },
    ];
  const out = linesOf(sources, live, null);
  expect(out[0]).toEqual({ ...line("Hop.", "Saute."), part: "about", most: 420 });
  expect(out[1]).toMatchObject({ to: null, seen: false });
  expect(leftIn({ lines: out })).toEqual({ left: 4, blank: 4, all: 5 });
  // Once there is a draft, only what is in it counts.
  const mine = linesOf(sources, live, [line("New", "Neuf", { by: "ai", seen: false })]);
  expect(mine.map(({ to }) => to)).toEqual([null, "Neuf", null, null, null]);
  expect(leftIn({ lines: mine })).toEqual({ left: 5, blank: 4, all: 5 });
  expect(languageTally([{ live: true }, { live: false }])).toEqual({ on: 2, all: 3 });
});

it("knows a change from what players read, and sends only what was looked at and is still said", () => {
  const live = [
      { from: "Hop.", to: "Saute." },
      { from: "New", to: "Neuf" },
    ],
    start = startFrom(live);
  expect(sameWords([...start].reverse(), live)).toBe(true);
  const next = withLine(start, line("New", "Nouveau"));
  expect(next).toHaveLength(2);
  expect(sameWords(next, live)).toBe(false);
  expect(withLine(start, line("Wet", "Mouillé"))).toHaveLength(3);
  expect(
    pairsOf(
      [...next, line("Wet", "Mouillé", { seen: false }), line("Old", "Vieux"), line("Hats", null)],
      new Set(["Hop.", "New", "Wet", "Hats"]),
    ),
  ).toEqual([live[0]!, { from: "New", to: "Nouveau" }]);
  expect(changedPairs([live[0]!, { from: "New", to: "Nouveau" }, { from: "Wet", to: "Mouillé" }], live)).toEqual([
    { from: "New", to: "Nouveau", was: "Neuf" },
    { from: "Wet", to: "Mouillé", was: null },
  ]);
});

it("gives a player both halves of a thing in their language, or neither, and never tells a secret", () => {
  const page = {
    about: "Hop.",
    updates: [
      { title: "New", body: "More frogs." },
      { title: "New", body: "Older." },
    ],
    achievements: [
      { title: "Wet", description: "Hop." },
      { title: null, description: null },
    ],
  } as unknown as GamePage;
  const french = spoken({
    code: "fr",
    words: [
      ["Hop.", "Saute."],
      ["New", "Neuf"],
      ["More frogs.", "Plus de grenouilles."],
      ["Wet", "Mouillé"],
    ].map(([from, to]) => ({ from: from!, to: to! })),
  });
  expect(pageIn(page, null)).toBe(page);
  expect(pageIn(page, french)).toMatchObject({
    about: "Saute.",
    aboutIn: "fr",
    updates: [
      { title: "Neuf", body: "Plus de grenouilles.", in: "fr" },
      { title: "New", body: "Older." },
    ],
    achievements: [
      { title: "Mouillé", description: "Saute.", in: "fr" },
      { title: null, description: null },
    ],
  });
  expect(pageIn(page, french).updates[1]).not.toHaveProperty("in");
  // English that changed since has no translation, so players read it as it is.
  expect(pageIn({ ...page, about: "Hop far." }, french)).not.toHaveProperty("aboutIn");
  const extra = { name: "New", says: "Hop.", priceCents: 1 };
  expect(extraIn(extra, french)).toEqual({ name: "Neuf", says: "Saute.", priceCents: 1, in: "fr" });
  expect([extraIn(extra, null), extraIn({ ...extra, says: "Six hats." }, french)]).toEqual([
    extra,
    { ...extra, says: "Six hats." },
  ]);
});
