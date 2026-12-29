// The checks that stand in for a fluent reader (plan, Slice 11.6 E; docs/superpowers/languages.md): every language
// Ruken has is all there, and leaves out no name, number or link, no line in English and none of the word list's words.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { longWords } from "../../../.storybook/long-words.ts";
import { languageOf } from "../../../src/lib/words/languages.ts";
import { FINE } from "../../support/fine-lines.ts";
import { ENGLISH_ONLY, inputsOf, termsIn, WORDS_FOLDER, wrongIn, type Inputs, type Language } from "../../support/translation.ts";

const files = readdirSync(WORDS_FOLDER, { recursive: true, encoding: "utf8" }).map(path => path.replaceAll("\\", "/")).filter(path => path.endsWith(".ts") && languageOf(path));
const folderOf = (file: string) => dirname(file) === "." ? "" : dirname(file);
const english = files.filter(file => file.endsWith("en.ts") && !ENGLISH_ONLY.includes(folderOf(file)));
const codes = [...new Set(files.map(file => languageOf(file)!.language))].filter(code => code !== "en");
const doc = readFileSync(join(import.meta.dir, "../../../docs/superpowers/languages.md"), "utf8");
const inputs = inputsOf(english);
const wordsOf = async (file: string) => (await import(join(WORDS_FOLDER, file)) as { words: unknown }).words;

for (const code of codes)
  describe(code, () => {
    it("has every folder, and none that stays in English", () =>
      expect(files.filter(file => languageOf(file)!.language === code).map(folderOf).sort()).toEqual(english.map(folderOf).sort()));

    it.each(english)("says all that %s says", async file => {
      const theirs = file.replace(/en\.ts$/, `${code}.ts`);
      if (!files.includes(theirs)) return; // the test above names it
      expect(wrongIn(folderOf(file), await wordsOf(file), await wordsOf(theirs), inputs.get(file)!, { code, terms: termsIn(doc, code), fine: FINE[code] })).toEqual([]);
    });
  });

it("excuses only lines that are there", async () => {
  for (const [code, lines] of Object.entries(FINE))
    for (const [line, reason] of Object.entries(lines)) {
      const [folder = "", path = ""] = line.split(":");
      expect(codes, line).toContain(code);
      expect(reason.length, line).toBeGreaterThan(10);
      const words = await wordsOf(join(folder, "en.ts"));
      expect(path.split(".").reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], words), line).toBeDefined();
    }
});

it.each(english)("reads every line of %s, and the made-up long language keeps all of it", async file => {
  const words = await wordsOf(file);
  expect(wrongIn(folderOf(file), words, longWords(words), inputs.get(file)!, { code: "en" })).toEqual([]);
});

describe("the checks", () => {
  const SAID = {
    hello: (name: string) => `Hello ${name}`, days: (n: number) => n === 1 ? "1 day left" : `${n} days left`, none: (at: string | null) => at ? `Until ${at}` : "Always",
    price: "It costs $1,234.50.", link: "Read https://ruken.io/help first.", type: "Reply STOP to Ruken.", save: "Save", list: ["One", "Two"], clips: "Your clips are here",
  };
  const INPUTS: Inputs = new Map([["hello", [["ZoëQuill"]]], ["days", [[0, 1, 2, 5]]], ["none", [["ZoëQuill", null]]]]);
  const FRENCH: typeof SAID = {
    hello: name => `Bonjour ${name}`, days: n => n === 2 ? "Encore deux jours" : `Encore ${n} jours`, none: at => at ? `Jusqu'à ${at}` : "Toujours",
    price: "Ça coûte 1 234,50 $.", link: "Lis d'abord https://ruken.io/help.", type: "Réponds STOP à Ruken.", save: "Enregistrer", list: ["Un", "Deux"], clips: "Tes clips sont ici",
  };
  const fr: Language = { code: "fr", terms: termsIn(doc, "fr") };
  const wrong = (changed: Partial<Record<keyof typeof SAID, unknown>>, language = fr) => wrongIn("x", SAID, { ...FRENCH, ...changed }, INPUTS, language);

  it("pass a good translation", () => expect(wrong({})).toEqual([]));

  it.each<[string, Partial<Record<keyof typeof SAID, unknown>>, string]>([
    ["a name left out", { hello: () => "Bonjour" }, "x:hello leaves out what it is given, ZoëQuill (\"Bonjour\")"],
    ["a number left out", { days: () => "Encore des jours" }, "x:days leaves out the number 5 (\"Encore des jours\")"],
    ["another price", { price: "Ça coûte 1 234,00 $." }, "x:price leaves out the number 123450 (\"Ça coûte 1 234,00 $.\")"],
    ["a number that isn't there", { save: "Enregistrer 30" }, "x:save has a number English doesn't, 30 (\"Enregistrer 30\")"],
    ["a link left out", { link: "Lis d'abord l'aide." }, "x:link leaves out https://ruken.io/help (\"Lis d'abord l'aide.\")"],
    ["a word to type changed", { type: "Réponds ARRÊT à Ruken." }, "x:type leaves out STOP (\"Réponds ARRÊT à Ruken.\")"],
    ["a line in English", { save: "Save" }, "x:save is left in English (\"Save\")"],
    ["a line partly in English", { clips: "Ici : your clips are here" }, "x:clips has English in it: your clips are here (\"Ici : your clips are here\")"],
    ["another word than the list's", { clips: "Tes vidéos sont ici" }, "x:clips doesn't use the word list's word for \\bclips?\\b (\"Tes vidéos sont ici\")"],
    ["an empty line", { save: "" }, "x:save is empty (\"\")"],
    ["code shown to someone", { hello: (name: string) => `Bonjour ${name} ${undefined}` }, "x:hello shows code (\"Bonjour ZoëQuill undefined\")"],
    ["a list cut short", { list: ["Un"] }, "x:list.1 isn't the same kind of thing as in English (\"undefined\")"],
  ])("find %s", (_, changed, found) => expect(wrong(changed)).toContain(found));

  it("find English inside another alphabet, where one word is enough", () => {
    const ja: Language = { code: "ja", terms: termsIn(doc, "ja") };
    const says = (line: string) => wrongIn("x", { a: "Your clips are saved on Ruken" }, { a: line }, new Map(), ja);
    expect(says("クリップをRukenに保存しました")).toEqual([]);
    expect(says("クリップをRukenにsavedしました")[0]).toContain("has English in it: saved");
    expect(says("Your clips are on Ruken")[0]).toContain("is left in English");
  });

  it("know the word list's words by their start, in any of their forms", () => {
    const ru = (from: string, line: string) => wrongIn("x", { a: from }, { a: line }, new Map(), { code: "ru", terms: termsIn(doc, "ru") });
    expect([ru("In your feed", "В вашей ленте"), ru("3 friends", "3 друга"), ru("No friends", "Нет друзей"), ru("On your wishlist", "В вашем списке желаний")]).toEqual([[], [], [], []]);
    expect(ru("In your feed", "В вашем потоке")).toHaveLength(1);
  });

  it("have a word for each of the list's in all seven languages", () => {
    for (const code of ["es", "pt-BR", "ja", "ko", "zh-Hans", "fr", "ru"]) {
      expect(termsIn(doc, code)).toHaveLength(15);
      for (const { must } of termsIn(doc, code)) expect(must.test("")).toBe(false);
    }
  });

  it("let a line be right for a reason", () => expect(wrong({ save: "Save" }, { ...fr, fine: { "x:save": "French says it too" } })).toEqual([]));
});
