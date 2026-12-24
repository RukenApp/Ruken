import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { COVERED_SINCE, reportsOpen, saidYesToEvents } from "../../../src/features/kit/kit.ts";
import { readConsent } from "../../../src/features/shell/consent.ts";
import { words } from "../../../src/lib/words/en.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";

const production = { auth: { production: true, baseURL: "", secret: "" } }, preview = { auth: { ...production.auth, production: false } };

it("is closed in production until the legal words cover it, and open in a preview", () => {
  expect(reportsOpen(production, null)).toBe(false);
  expect(reportsOpen(production, "2027-01-31")).toBe(true);
  expect(reportsOpen(preview, null)).toBe(true);
});

it("counts a yes to events once the switch spoke of them, on its first day too, and never an older yes or a no", () => {
  const said = (value: string, since: string | null = "2027-01-31") => saidYesToEvents(readConsent(value, undefined, since));
  expect(["v2.2026-12-20.01", "v2.2027-02-01.11", "v3.2027-01-31.01", "v3.2027-02-01.11"].map(value => said(value))).toEqual([false, false, true, true]);
  for (const no of ["", "v1.2026-11-30", "v2.2026-12-20.10", "v3.2027-02-01.10"]) expect(said(no), no).toBe(false);
  // Before then only a preview gets this far, and any yes will do.
  expect(said("v2.2026-12-20.01", null)).toBe(true);
  expect(said("v2.2026-12-20.10", null)).toBe(false);
});

it("is set on the day the live words cover it, and not before", () => {
  const legal = pickLegalWords("en"), privacy = JSON.stringify(legal.privacy);
  // Words with this mark wait for the owner, so they cover nothing yet. The marks go in the commit that sets the day (legal-words.test.ts).
  const waiting = ["src/lib/words/legal/en.ts", "src/lib/words/en.ts"].some(path => readFileSync(path, "utf8").includes("NOT LIVE YET (store"));
  const covered = [/achievement/i.test(privacy), /score/i.test(privacy), privacy.includes(words.cookies.likes.title) && /reach a level/i.test(privacy),
    /game/i.test(words.cookies.likes.line), /game/i.test(legal.cookiePage.likes.line)].map(says => says && !waiting);
  expect(covered).toEqual(covered.map(() => COVERED_SINCE !== null));
  if (COVERED_SINCE === null) return;
  expect(new Date(COVERED_SINCE).toISOString().slice(0, 10)).toBe(COVERED_SINCE);
});
