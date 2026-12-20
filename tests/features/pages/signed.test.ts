import { expect, it } from "bun:test";
import { isSignedForLegal, OWNER_READ } from "../../../src/features/pages/legal/signed.ts";
import { COOKIES_CHANGED, PRIVACY_CHANGED, TERMS_CHANGED } from "../../../src/features/pages/changed.ts";

const dates = [TERMS_CHANGED, PRIVACY_CHANGED, COOKIES_CHANGED];

it("accepts approval earlier on the same UTC day, but requires a new yes after a later edit", () => {
  const approval = "2026-12-20T09:00:00Z";
  expect(isSignedForLegal(approval, dates)).toBe(true);
  expect(isSignedForLegal(approval, [new Date("2026-12-21T12:00:00Z"), ...dates])).toBe(false);
  expect(isSignedForLegal("2026-12-19T23:30:00-02:00", dates)).toBe(true);
  expect(isSignedForLegal("2026-12-20T01:00:00+02:00", dates)).toBe(false);
});

it("keeps the revised Privacy page unsigned pending owner review", () => {
  expect(OWNER_READ).toBeNull();
  expect(isSignedForLegal(OWNER_READ, dates)).toBe(false);
});

it("fails closed without valid dates and an approval", () => {
  expect(isSignedForLegal(null, dates)).toBe(false);
  expect(isSignedForLegal("unknown", dates)).toBe(false);
  expect(isSignedForLegal("2026-12-20T09:00:00Z", [])).toBe(false);
  expect(isSignedForLegal("2026-12-20T09:00:00Z", [new Date(NaN)])).toBe(false);
});
