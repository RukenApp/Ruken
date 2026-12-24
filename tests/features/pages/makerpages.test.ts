import { expect, it } from "bun:test";
import reasons from "../../../src/features/checks/library/send-back-reasons.json" with { type: "json" };
import { sentBackNotes, type SentBackNotes } from "../../../src/features/pages/makerpages/notes.ts";
import { words } from "../../../src/lib/words/makerpages/en.ts";
import { load as choose } from "../../../src/routes/(public)/how-we-choose/+page.server.ts";
import { load as makers } from "../../../src/routes/(public)/for-makers/+page.server.ts";

it("shows each send-back note word for word, with Your game as the name", async () => {
  const notes = sentBackNotes(words.yourGame);
  expect(Object.keys(notes)).toEqual(["not_good_enough", "breaks", "wont_start", "ads", "not_listed"]);
  // `ads` is a reason for two parts, with a note for each, so the part is checked too.
  for (const [code, part] of [["not_good_enough", "files"], ["breaks", "files"], ["wont_start", "files"], ["ads", "files"], ["not_listed", "other_websites"]] as const) {
    const real = reasons.find(reason => reason.code === code && reason.parts.includes(part));
    expect(real, code).toBeDefined();
    expect(notes[code]).toBe(real!.maker.replaceAll("{name}", "Your game"));
  }
  expect(notes.not_good_enough).toBe("Your game works, but it isn't good enough for Ruken yet. Change this first:");
  for (const load of [choose, makers]) {
    const data = await load({ parent: async () => ({ languages: ["en"] }), locals: { root: { auth: { production: true } } } } as never) as { notes: SentBackNotes };
    expect(data.notes).toEqual(notes);
  }
});

it("says who looks at a game in two ways, and only one names the AI", () => {
  const { looks, choose: { steps } } = words;
  for (const said of [looks.person, ...steps.person.flatMap(({ title, detail }) => [title, detail])]) expect(said).not.toMatch(/\bAI\b/);
  expect(looks.person).toBe("A person plays every game that gets in. No game goes out without that.");
  expect(looks.ai).toBe("Our AI looks first and turns down only the obvious noes, such as a game that doesn't start or has ads. A person plays everything else.");
  expect(steps.ai.map(({ title }) => title)).toContain("Our AI looks first");
});

// Section 7 of the public pages spec: each of these isn't true today, or nothing backs it.
it("leaves out what isn't true today", () => {
  // The line about bringing a fan is on the page only where makers have links for it: tests/features/money/fans-open.test.ts.
  const said = JSON.stringify({ ...words, makers: { ...words.makers, fan: "" } });
  for (const untrue of [/plays every game sent/i, /is a copy/i, /look again/i, /big stores/i, /every device/i, /we try each game/i, /bring a fan/i, /Ready in/])
    expect(said).not.toMatch(untrue);
  expect(said).toContain("Extras aren't open yet.");
  expect(said).toContain("Nobody pays yet: Ruken is free in the public beta.");
});
