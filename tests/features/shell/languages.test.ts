// The languages a person's browser asks for, best first, from its Accept-Language header. The root layout hands this
// list to pickWords(), which falls back to English.
import { describe, expect, it } from "bun:test";
import { languageOfRequest, wantedLanguages } from "../../../src/features/shell/languages.ts";

describe("the languages a browser asks for", () => {
  it("is empty with no header", () => {
    expect(wantedLanguages(null)).toEqual([]);
    expect(wantedLanguages("")).toEqual([]);
  });

  it("keeps the browser's order when no weights are given", () => {
    expect(wantedLanguages("pt-BR, pt, en")).toEqual(["pt-BR", "pt", "en"]);
  });

  it("puts the heaviest first and keeps ties in order", () => {
    expect(wantedLanguages("en;q=0.5, fr-CA;q=0.9, fr;q=0.9, de")).toEqual(["de", "fr-CA", "fr", "en"]);
  });

  it("drops the wildcard, a zero weight, an unreadable weight and junk", () => {
    expect(wantedLanguages("*, es;q=0, ;q=1, it;q=abc, nl")).toEqual(["nl"]);
  });
});

it("answers in English while Ruken has none of the languages asked for", () => {
  const request = new Request("https://ruken.test/", { headers: { "accept-language": "xx, qq;q=0.5" } });
  expect(languageOfRequest(request, { get: () => "zz" })).toBe("en");
});
