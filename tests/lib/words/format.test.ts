// format.ts: dates, times, numbers and prices by language and country, and release times in Central Time (spec
// 2026-12-12 slice 1, criterion 5). The clock is injected, so "today" and "now" never depend on when tests run.
import { describe, expect, it } from "bun:test";
import { localeOf, makeFormat } from "../../../src/lib/words/format.ts";

// 2026-12-12 19:50 UTC is 1:50 PM in Chicago (CST, UTC-6).
const NOW = new Date("2026-12-12T19:50:00Z");
const clock = () => NOW;
const us = makeFormat({ language: "en", country: "US", timeZone: "UTC" }, clock);
const de = makeFormat({ language: "de", country: "DE", timeZone: "Europe/Berlin" }, clock);

// Intl puts narrow and thin spaces in some formats; compare words, not space kinds.
const plain = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

describe("format by language and country", () => {
  it("writes a date the person's way, today by default", () => {
    expect(us.date()).toBe("December 12, 2026");
    expect(de.date()).toBe("12. Dezember 2026");
    expect(us.date(new Date("2027-01-30T12:00:00Z"))).toBe("January 30, 2027");
  });

  it("writes a time of day in the person's zone, now by default", () => {
    expect(plain(us.time())).toBe("7:50 PM");
    expect(de.time()).toBe("20:50");
  });

  it("writes a number with the country's separators", () => {
    expect(us.number(1240)).toBe("1,240");
    expect(de.number(1240.5)).toBe("1.240,5");
  });

  it("writes a price from cents, with the currency's own decimals", () => {
    expect(us.price(499, "USD")).toBe("$4.99");
    expect(plain(de.price(549, "EUR"))).toBe("5,49 €");
    expect(plain(us.price(500, "JPY"))).toBe("¥500");
  });
});

describe("release times in Central Time", () => {
  it("is today when it falls on today's date in Chicago, whatever the reader's zone", () => {
    const noon = new Date("2026-12-12T18:00:00Z");
    const release = us.release(noon);
    expect({ ...release, time: plain(release.time) }).toEqual({
      today: true,
      day: "December 12",
      time: "12 PM Central Time",
    });
    expect(de.release(noon).today).toBe(true);
  });

  it("omits whole-hour minutes on a 12-hour clock in winter and summer", () => {
    const later = makeFormat({ language: "en", country: "US" }, clock);
    expect(plain(later.release(new Date("2027-01-30T15:30:00Z")).time)).toBe("9:30 AM Central Time");
    expect(plain(later.release(new Date("2027-07-04T17:00:00Z")).time)).toBe("12 PM Central Time");
    expect(later.release(new Date("2027-01-30T15:30:00Z"))).toMatchObject({ today: false, day: "January 30" });
  });

  it("goes by Chicago's day, not UTC's: 11 PM Chicago on the 12th is the 13th in UTC", () => {
    const late = new Date("2026-12-13T05:00:00Z");
    expect(us.release(late)).toMatchObject({ today: true, day: "December 12" });
    const tomorrow = makeFormat({ language: "en", country: "US" }, () => new Date("2026-12-13T06:30:00Z"));
    expect(tomorrow.release(late).today).toBe(false);
  });

  it("writes the release in the reader's language", () => {
    expect(de.release(new Date("2027-01-30T18:00:00Z")).day).toBe("30. Januar");
  });
});

describe("localeOf", () => {
  it("joins language and country, and falls back to US English for a broken tag", () => {
    expect(localeOf({ language: "pt", country: "BR" })).toBe("pt-BR");
    expect(localeOf({ language: "pt-BR", country: "US" })).toBe("pt-BR");
    expect(localeOf({ language: "zh-Hans", country: "US" })).toBe("zh-Hans-US");
    expect(localeOf({ language: "fr" })).toBe("fr");
    expect(localeOf({ language: "not a tag!" })).toBe("en-US");
  });
});

it.each(["en-GB", "fr-FR", "de-DE"])("keeps minutes on a 24-hour clock in %s", language => {
  const format = makeFormat({ language });
  expect(plain(format.release(new Date("2027-06-01T17:00:00Z")).time)).toBe("12:00 Central Time");
  expect(plain(format.release(new Date("2027-06-01T17:05:00Z")).time)).toBe("12:05 Central Time");
});
