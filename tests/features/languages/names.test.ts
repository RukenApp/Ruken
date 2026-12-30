import { expect, it } from "bun:test";
import gameLanguages from "../../../src/features/games/library/languages.json" with { type: "json" };
import {
  allLanguages,
  codesFor,
  englishName,
  isLanguage,
  nativeName,
} from "../../../src/features/languages/languages.ts";

it("has every language a game can be in but English, each by the name it calls itself", () => {
  expect(allLanguages.map(({ code }) => code as string).sort()).toEqual(
    Object.keys(gameLanguages)
      .filter(code => code !== "en")
      .sort(),
  );
  for (const { code, name } of allLanguages) {
    expect(name.trim(), code).toBe(name);
    expect(name, code).toBeTruthy();
    expect(englishName(code), code).not.toBe(code);
  }
  expect([isLanguage("fr"), isLanguage("en"), isLanguage("toString"), isLanguage(null)]).toEqual([
    true,
    false,
    false,
    false,
  ]);
  expect([nativeName("fr"), nativeName("xx")]).toEqual(["Français", "xx"]);
});

it("reads what a person's browser asks for, the one they want most first, and stops at English", () => {
  for (const [wanted, codes] of [
    [[], []],
    [["en-GB", "fr"], []],
    [["fr-CA", "en", "de"], ["fr"]],
    [["pt-PT", "pt"], ["pt-BR"]],
    [
      ["FR", " ja "],
      ["fr", "ja"],
    ],
    [["zh"], ["zh-Hans"]],
    [["zh-CN"], ["zh-Hans"]],
    [
      ["zh-TW", "zh"],
      ["zh-Hant", "zh-Hans"],
    ],
    [["zh-Hant-HK"], ["zh-Hant"]],
    [["zh-Hans-HK"], ["zh-Hans"]],
    [["xx", "", "constructor", "es-419"], ["es"]],
  ] as const)
    expect(codesFor(wanted), wanted.join()).toEqual([...codes]);
});
