// The consent record (spec slice 1, criterion 9): the `rk_consent` cookie holds the day and the two choices the owner
// asked for, "Finds what breaks" (errors) and "Shows what people like" (analytics), as `v2.<day>.<errors><analytics>`.
// V1's one-yes value `v1.<day>`, no record and anything unreadable read as both off, so the person is asked again.
import { describe, expect, it } from "bun:test";
import { CONSENT_COOKIE, consentCookie, consentValue, readConsent } from "../../../src/features/shell/consent.ts";

describe("the consent record", () => {
  it("is the rk_consent cookie", () => {
    expect(CONSENT_COOKIE).toBe("rk_consent");
  });

  it("reads each of the four v2 values", () => {
    expect(readConsent("v2.2026-12-12.00")).toEqual({ errors: false, analytics: false, day: "2026-12-12" });
    expect(readConsent("v2.2026-12-12.10")).toEqual({ errors: true, analytics: false, day: "2026-12-12" });
    expect(readConsent("v2.2026-12-12.01")).toEqual({ errors: false, analytics: true, day: "2026-12-12" });
    expect(readConsent("v2.2026-12-12.11")).toEqual({ errors: true, analytics: true, day: "2026-12-12" });
  });

  it("reads V1's one yes as both off, so the person is asked again", () => {
    expect(readConsent("v1.2026-11-30")).toEqual({ errors: false, analytics: false, day: null });
  });

  it("reads no record, or anything it does not know, as both off", () => {
    for (const value of [undefined, null, "", "v2", "v2.2026-12-12", "v2.2026-12-12.1", "v2.2026-12-12.12", "v3.2026-12-12.11", "v2.yesterday.11", "11"])
      expect(readConsent(value)).toEqual({ errors: false, analytics: false, day: null });
  });

  it("finds the record among a page's other cookies", () => {
    expect(readConsent(undefined, "a=1; rk_consent=v2.2026-12-12.01; b=2")).toEqual({ errors: false, analytics: true, day: "2026-12-12" });
    expect(readConsent(undefined, "a=1; xrk_consent=v2.2026-12-12.11")).toEqual({ errors: false, analytics: false, day: null });
  });

  it("writes the day it was saved and both choices, and reads back what it wrote", () => {
    const at = new Date("2026-12-12T23:59:00Z");
    for (const errors of [false, true])
      for (const analytics of [false, true]) {
        const value = consentValue({ errors, analytics }, at);
        expect(value).toBe(`v2.2026-12-12.${errors ? 1 : 0}${analytics ? 1 : 0}`);
        expect(readConsent(value)).toEqual({ errors, analytics, day: "2026-12-12" });
      }
  });

  it("lasts a year, for the whole site, and is sent only over https on https", () => {
    const value = "v2.2026-12-12.10";
    expect(consentCookie(value, true)).toBe("rk_consent=v2.2026-12-12.10; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
    expect(consentCookie(value, false)).toBe("rk_consent=v2.2026-12-12.10; Path=/; Max-Age=31536000; SameSite=Lax");
  });
});
