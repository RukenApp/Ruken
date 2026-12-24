import { expect, it } from "bun:test";
import { COVERED_SINCE, reportsOpen, saidYesToEvents } from "../../../src/features/kit/kit.ts";
import { COOKIES_CHANGED, PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { words } from "../../../src/lib/words/en.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";

const production = { auth: { production: true, baseURL: "", secret: "" } }, preview = { auth: { ...production.auth, production: false } };

it("is closed in production until the legal words cover it, and open in a preview", () => {
  expect(reportsOpen(production, null)).toBe(false);
  expect(reportsOpen(production, "2027-01-31")).toBe(true);
  expect(reportsOpen(preview, null)).toBe(true);
});

it("counts a yes to events from the day the switch spoke of them, and never a no", () => {
  const said = (day: string | null, analytics = true) => saidYesToEvents({ analytics, day }, "2027-01-31");
  expect(["2026-12-20", "2027-01-30", "2027-01-31", "2027-02-01"].map(day => said(day))).toEqual([false, false, true, true]);
  expect(said("2027-02-01", false)).toBe(false);
  expect(said(null)).toBe(false);
  // Before then only a preview gets this far, and any yes will do.
  expect(saidYesToEvents({ analytics: true, day: "2026-12-20" }, null)).toBe(true);
  expect(saidYesToEvents({ analytics: false, day: "2026-12-20" }, null)).toBe(false);
});

it("is set on the day the live words cover it, and not before", () => {
  const legal = pickLegalWords("en"), privacy = JSON.stringify(legal.privacy);
  const covered = [/achievement/i.test(privacy), /score/i.test(privacy), privacy.includes(words.cookies.likes.title) && /reach a level/i.test(privacy),
    /game/i.test(words.cookies.likes.line), /game/i.test(legal.cookiePage.likes.line)];
  expect(covered).toEqual(covered.map(() => COVERED_SINCE !== null));
  if (COVERED_SINCE === null) return;
  expect(new Date(COVERED_SINCE).toISOString().slice(0, 10)).toBe(COVERED_SINCE);
  // The words can change again later, so their day is this one or after it.
  for (const changed of [PRIVACY_CHANGED, COOKIES_CHANGED]) expect(COVERED_SINCE <= changed.toISOString().slice(0, 10)).toBe(true);
});
