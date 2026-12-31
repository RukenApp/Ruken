// The consent record (spec slice 1, criterion 9): the `rk_consent` cookie holds the day and the two choices the owner
// asked for, "Finds what breaks" (errors) and "Shows what people like" (analytics), as `v2.<day>.<errors><analytics>`.
// V1's one-yes value `v1.<day>`, no record and anything unreadable read as both off, so the person is asked again. An answer given once
// the second switch speaks of games is saved as `v3`, and an older yes to that switch is asked about once more.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { COOKIES_CHANGED, PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import {
  CONSENT_COOKIE,
  consentCookie,
  consentValue,
  COVERED_SINCE,
  readConsent,
} from "../../../src/features/shell/consent.ts";
import { words } from "../../../src/lib/words/en.ts";

const LIVE = "2027-01-31";

describe("the consent record", () => {
  it("is the rk_consent cookie", () => {
    expect(CONSENT_COOKIE).toBe("rk_consent");
  });

  it("reads each of the four v2 values", () => {
    const read = (value: string) => readConsent(value, undefined, null);
    expect(read("v2.2026-12-12.00")).toEqual({ errors: false, analytics: false, day: "2026-12-12", answered: true });
    expect(read("v2.2026-12-12.10")).toEqual({ errors: true, analytics: false, day: "2026-12-12", answered: true });
    expect(read("v2.2026-12-12.01")).toEqual({ errors: false, analytics: true, day: "2026-12-12", answered: true });
    expect(read("v2.2026-12-12.11")).toEqual({ errors: true, analytics: true, day: "2026-12-12", answered: true });
  });

  it("reads V1's one yes as both off, so the person is asked again", () => {
    expect(readConsent("v1.2026-11-30")).toEqual({ errors: false, analytics: false, day: null, answered: false });
  });

  it("reads no record, or anything it does not know, as both off", () => {
    for (const value of [
      undefined,
      null,
      "",
      "v2",
      "v2.2026-12-12",
      "v2.2026-12-12.1",
      "v2.2026-12-12.12",
      "v4.2026-12-12.11",
      "v2.2026-12-12.11x",
      "v2.yesterday.11",
      "11",
    ])
      expect(readConsent(value)).toEqual({ errors: false, analytics: false, day: null, answered: false });
  });

  it("finds the record among a page's other cookies", () => {
    expect(readConsent(undefined, "a=1; rk_consent=v2.2026-12-12.10; b=2")).toEqual({
      errors: true,
      analytics: false,
      day: "2026-12-12",
      answered: true,
    });
    expect(readConsent(undefined, "a=1; xrk_consent=v2.2026-12-12.11")).toEqual({
      errors: false,
      analytics: false,
      day: null,
      answered: false,
    });
  });

  it("writes the day it was saved and both choices, and reads back what it wrote", () => {
    const at = new Date("2026-12-12T23:59:00Z");
    for (const since of [null, LIVE])
      for (const errors of [false, true])
        for (const analytics of [false, true]) {
          const value = consentValue({ errors, analytics }, at, undefined, since);
          expect(value).toBe(`${since ? "v3" : "v2"}.2026-12-12.${errors ? 1 : 0}${analytics ? "1c" : 0}`);
          expect(readConsent(value, undefined, since)).toEqual({
            errors,
            analytics,
            day: "2026-12-12",
            answered: true,
            ...(analytics && { visits: true }),
          });
        }
  });

  it("lasts a year, for the whole site, and is sent only over https on https", () => {
    const value = "v2.2026-12-12.10";
    expect(consentCookie(value, true)).toBe(
      "rk_consent=v2.2026-12-12.10; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
    );
    expect(consentCookie(value, false)).toBe("rk_consent=v2.2026-12-12.10; Path=/; Max-Age=31536000; SameSite=Lax");
  });
});

describe("an older yes to Shows what people like", () => {
  const older = "v2.2026-12-12.11";
  const live = (value: string) => readConsent(value, undefined, LIVE);

  it("asks nobody again before the switch speaks of games", () => {
    for (const value of ["v2.2026-12-12.00", "v2.2026-12-12.10", "v2.2026-12-12.01", older])
      expect(readConsent(value, undefined, null).answered, value).toBe(true);
  });

  it("is asked about once more from then on, and counts for screens until it is answered", () => {
    expect(live(older)).toEqual({ errors: true, analytics: true, day: "2026-12-12", answered: false });
    expect(live("v2.2026-12-12.01")).toMatchObject({ analytics: true, answered: false });
    // A page left open since before then still saves the old answer, whatever the day.
    expect(live("v2.2027-02-14.01").answered).toBe(false);
  });

  it("is never asked about when it was a no", () => {
    for (const value of ["v2.2026-12-12.00", "v2.2026-12-12.10"])
      expect(live(value), value).toMatchObject({ analytics: false, answered: true });
  });

  it("is asked about once: either answer ends it, on the first day and with a clock that is wrong", () => {
    for (const day of [LIVE, "2027-02-14", "2001-01-01"])
      for (const analytics of [true, false])
        expect(live(consentValue({ errors: true, analytics }, new Date(day), undefined, LIVE)), day).toMatchObject({
          analytics,
          answered: true,
        });
  });

  it("stays one, with its own day, when only Finds what breaks changes", () => {
    const value = consentValue({ errors: false, analytics: true }, new Date("2027-02-14"), live(older), LIVE);
    expect(value).toBe("v2.2026-12-12.01");
    expect(live(value)).toEqual({ errors: false, analytics: true, day: "2026-12-12", answered: false });
    // With nothing left to ask, the same change is saved as any other.
    for (const [before, after] of [
      ["v3.2027-02-01.11", "v3.2027-02-14.01"],
      ["v2.2026-12-12.10", "v3.2027-02-14.00"],
      ["", "v3.2027-02-14.00"],
    ] as const)
      expect(
        consentValue({ errors: false, analytics: live(before).analytics }, new Date("2027-02-14"), live(before), LIVE),
        before,
      ).toBe(after);
  });
});

describe("a yes from before the visit counter was named", () => {
  const at = new Date("2027-01-05"),
    before = readConsent("v2.2026-12-12.01", undefined, null);

  it("doesn't start the counter, also after the other switch changes", () => {
    expect(before.visits).toBeUndefined();
    const value = consentValue({ errors: true, analytics: true }, at, before, null);
    expect(value).toBe("v2.2027-01-05.11");
    expect(readConsent(value, undefined, null).visits).toBeUndefined();
  });

  it("starts it once they say yes again, and keeps it through a change to the other switch", () => {
    const again = readConsent(consentValue({ errors: false, analytics: true }, at, undefined, null), undefined, null);
    expect(again.visits).toBe(true);
    expect(consentValue({ errors: true, analytics: true }, at, again, null)).toBe("v2.2027-01-05.11c");
    expect(readConsent("v2.2027-01-05.10c", undefined, null).visits).toBeUndefined();
  });
});

describe("the day the words speak of games", () => {
  it("is set when those words go live, and not before", () => {
    const waiting = /NOT LIVE YET \(store\)[^\n]*\n\s*likes:/.test(
      readFileSync("src/lib/words/en.ts", "utf8").replaceAll("\r\n", "\n"),
    );
    expect(COVERED_SINCE !== null).toBe(!waiting && /games/.test(words.cookies.likes.line));
    if (COVERED_SINCE === null) return;
    expect(new Date(COVERED_SINCE).toISOString().slice(0, 10)).toBe(COVERED_SINCE);
    // The pages' dates move with it. They can move again later, and never stand before it.
    for (const changed of [PRIVACY_CHANGED, COOKIES_CHANGED])
      expect(changed.toISOString().slice(0, 10) >= COVERED_SINCE).toBe(true);
  });

  it("is written in one place", () => {
    const days = readdirSync("src/features", { recursive: true, encoding: "utf8" })
      .filter(path => /\.(?:ts|svelte)$/.test(path))
      .flatMap(path =>
        [
          ...readFileSync("src/features/" + path, "utf8").matchAll(/\bconst COVERED_SINCE: string \| null = ([^;]+);/g),
        ].map(([, day]) => day),
      );
    expect(days).toHaveLength(1);
  });
});
