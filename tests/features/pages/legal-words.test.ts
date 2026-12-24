// A line of Terms, Privacy or Cookies whose code isn't on main has a NOT LIVE YET mark above it (src/lib/words/legal/en.ts). The pages'
// dates move when the owner has read the words and they go live, so by then every mark is gone: its code merged, or its line came out.
import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { COOKIES_CHANGED, PRIVACY_CHANGED, TERMS_CHANGED } from "../../../src/features/pages/changed.ts";

// The newest date on the three pages while the marks were made.
const BEFORE = new Date("2026-12-20T12:00:00Z");

it("says nothing about code that isn't live once the pages' dates move", () => {
  const marks = ["src/lib/words/legal/en.ts", "src/lib/words/en.ts"]
    .flatMap(path => readFileSync(path, "utf8").match(/NOT LIVE YET \([^)]+\)/g) ?? []);
  const moved = [TERMS_CHANGED, PRIVACY_CHANGED, COOKIES_CHANGED].some(date => date > BEFORE);
  expect(moved ? marks : []).toEqual([]);
});
