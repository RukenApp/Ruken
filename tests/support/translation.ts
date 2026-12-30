// What a computer can tell about a translation without speaking the language (plan, Slice 11.6 E): every name, number and
// link of the English is there, nothing is left in English, and the same word is used for the same thing. It can't tell
// whether a line is right: the readers in the plan do that.
import { join, relative } from "node:path";
import ts from "typescript";
import { KEPT } from "./kept.ts";

export const WORDS_FOLDER = join(import.meta.dir, "../../src/lib/words");

/** Folders no language translates (plan, Slice 11.6: the staff rooms and the legal pages stay in English). */
export const ENGLISH_ONLY = ["staff", "moneydesk", "creatordesk", "helpdesk", "legal"];

/** What to hand each input of each word that takes one, by the word's path: `counts.clips` → `[["Zqoell"], [0, 1, …]]`. */
export type Inputs = Map<string, unknown[][]>;

/** One of Ruken's own words: how English says it, and what a line that says it must hold in the language. */
export interface Term {
  english: RegExp;
  must: RegExp;
}

export interface Language {
  code: string;
  terms?: readonly Term[];
  /** What to let past, by line (`folder:path`, `:path` for the shared file) and then by a part of the complaint, each with the reason. */
  fine?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

// Made-up names, no word of any language. One plain word each, as some of them end up in an address.
const NAMES = ["Zqoell", "Mvyrn", "Kpaelfw", "Jthorx", "Wmoxl", "Vtullq"];
// Counts, then seconds and milliseconds: some words turn into minutes or hours above a point.
const NUMBERS = [0, 1, 2, 5, 21, 90, 1234, 3600, 7200, 61_000, 125_000];
const LETTERS: Record<string, RegExp> = {
  ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
  ko: /\p{Script=Hangul}/u,
  "zh-Hans": /\p{Script=Han}/u,
  ru: /\p{Script=Cyrillic}/u,
};

/** The inputs every word in these English files takes, read from their types. */
export function inputsOf(files: readonly string[]): Map<string, Inputs> {
  const program = ts.createProgram(
    files.map(file => join(WORDS_FOLDER, file)),
    {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      allowImportingTsExtensions: true,
      types: [],
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
    },
  );
  const checker = program.getTypeChecker();
  return new Map(
    files.map(file => {
      const source = program.getSourceFile(join(WORDS_FOLDER, file))!,
        found: Inputs = new Map();
      const samples = (type: ts.Type, name: string): unknown[] => {
        if (type.isUnion()) return type.types.flatMap(one => samples(one, name));
        if (type.isStringLiteral() || type.isNumberLiteral()) return [type.value];
        if (type.flags & ts.TypeFlags.BooleanLiteral) return [checker.typeToString(type) === "true"];
        if (type.flags & ts.TypeFlags.String) return [name];
        if (type.flags & ts.TypeFlags.Number) return NUMBERS;
        if (type.flags & ts.TypeFlags.Null) return [null];
        if (type.flags & ts.TypeFlags.Undefined) return [undefined];
        if (checker.isArrayType(type)) {
          const [inner] = checker.getTypeArguments(type as ts.TypeReference).flatMap(one => samples(one, name));
          return [[inner], [inner, NAMES.at(-1)]];
        }
        throw new Error(
          `${relative(WORDS_FOLDER, source.fileName)} takes an input this check has no example of: ${checker.typeToString(type)}`,
        );
      };
      const walk = (type: ts.Type, at: string) => {
        const [call] = type.getCallSignatures();
        if (call)
          return void found.set(
            at,
            call.parameters.map((input, i) => samples(checker.getTypeOfSymbolAtLocation(input, source), NAMES[i]!)),
          );
        if (type.flags & ts.TypeFlags.StringLike || checker.isArrayType(type) || checker.isTupleType(type)) return;
        for (const key of type.getProperties())
          walk(checker.getTypeOfSymbolAtLocation(key, source), at ? `${at}.${key.name}` : key.name);
      };
      const words = checker
        .getExportsOfModule(checker.getSymbolAtLocation(source)!)
        .find(({ name }) => name === "words")!;
      walk(checker.getTypeOfSymbolAtLocation(words, source), "");
      return [file, found];
    }),
  );
}

/** Every way of picking one from each list. */
const every = (lists: unknown[][]): unknown[][] =>
  lists.reduce<unknown[][]>((sets, list) => sets.flatMap(set => list.map(one => [...set, one])), [[]]);

const unkept = (line: string) =>
  [...(line.match(KEPT) ?? []), ...NAMES].reduce((left, kept) => left.replaceAll(kept, " "), line);
/** The numbers in a line, however its language writes them: "$1,234.50" and "1 234,50 $" are both 1234.5, and 9.99 isn't 999. */
const numbers = (line: string) =>
  (line.match(/\d+(?:[.,'’\s\u00a0\u202f]\d+)*/g) ?? []).flatMap(one => {
    const [, whole = one, cents] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(one)!;
    // A separator with three digits after it groups them. Any other stands between two numbers.
    const parts = whole.replace(/[.,'’\s\u00a0\u202f](?=\d{3}(?!\d))/g, "").match(/\d+/g) ?? [];
    return parts.map((part, i) => String(Number(cents && i === parts.length - 1 ? `${part}.${cents}` : part)));
  });
const DOLLARS = /\$|dollar|dólar|долл|ドル|달러|美元/i,
  OTHER_MONEY = /[€£¥₽₩円]|\b(?!US)[A-Z]{1,2}\$|\d\s?(?:元|원|euros?\b|reais\b|pesos?\b|руб)/i;
/** English that says a small number without its digits. */
const SMALL =
  /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|once|twice|first|second|third|both|half|double|every|an? (?:second|minute|hour|day|week|month|year|time))\b/i;
const TRADITIONAL = /[們說對時會過還這裡麼變儲遊戲開關點擊選擇請檔連結設]/,
  SIMPLIFIED = /[们这么说时变戏开关击选择请设为]/;
const wordsOf = (line: string): string[] => unkept(line).match(/[A-Za-zÀ-ÿ’']+/g) ?? [];

/** What is wrong with one line, given what English says there. `given` is what the line was handed. */
function wrongWith(english: string, line: string, given: readonly unknown[], language: Language): string[] {
  const wrong: string[] = [],
    bare = unkept(line),
    letters = LETTERS[language.code];
  if (english.trim() && !line.trim()) return ["is empty"];
  // A place on Ruken, such as /settings/devices, is no word.
  if (/^\/[\w/#?=&-]*$/.test(english)) return line === english ? [] : [`goes somewhere else than ${english}`];
  if (/\b(?:undefined|null|NaN)\b|\[object|=>|Invalid Date/.test(line)) wrong.push("shows code");
  for (const name of NAMES)
    if (english.includes(name) && !line.includes(name)) wrong.push(`leaves out what it is given, ${name}`);
  for (const kept of new Set(english.match(KEPT))) {
    const plain = kept.replace(/[.,!?:]+$/, "");
    if (!line.includes(plain)) wrong.push(`leaves out ${plain}`);
  }
  // A language may have a word for none, one or two ("yesterday" in English, "позавчера" in Russian).
  const counted = given.filter(one => typeof one === "number"),
    small = counted.some(one => one <= 2 || one >= 3600) ? ["0", "1", "2"] : [],
    said = numbers(line),
    first = numbers(english);
  for (const number of new Set(first))
    if (!said.includes(number) && !small.includes(number)) wrong.push(`leaves out the number ${number}`);
  // English spells small numbers out ("two days") where others write them.
  for (const number of new Set(said))
    if (
      !first.includes(number) &&
      !(Number(number) <= 12 && SMALL.test(english)) &&
      !(number === "1" && /\ban?\b/i.test(english)) &&
      !small.includes(number)
    )
      wrong.push(`has a number English doesn't, ${number}`);
  if (/\$\d/.test(english) && (!DOLLARS.test(line) || OTHER_MONEY.test(line))) wrong.push("doesn't say dollars");
  if (language.code === "zh-Hans" && TRADITIONAL.test(line)) wrong.push("is in traditional letters");
  if (language.code === "ja" && SIMPLIFIED.test(line)) wrong.push("is in Chinese letters");
  if (/ $/.test(english) && !/\s$/.test(line) && !/^(ja|zh)/.test(language.code))
    wrong.push("loses the space it ends with");
  const from = wordsOf(english),
    left = wordsOf(line);
  // "Clips" is French too: the word list says so.
  const same =
    !letters &&
    left.length > 0 &&
    left.every(word => language.terms?.some(({ english: says, must }) => says.test(word) && must.test(word)));
  if (from.join("").length > 1 && !same) {
    if (letters ? !letters.test(bare) : line.toLowerCase() === english.toLowerCase()) wrong.push("is left in English");
    else if (letters) {
      // Another program's menus ("Build Settings") have two names or more in a row, and may stay as that program shows them.
      const menus = (unkept(english).match(/\b[A-Z][a-z]+(?:[ -][A-Z][a-z]+)+\b/g) ?? []).map(menu =>
        menu.split(/[ -]/),
      );
      // "Open Build Settings": the first word of the line has its capital from there.
      const theirs = menus.flatMap(menu => (menu.length > 2 && english.startsWith(menu[0]!) ? menu.slice(1) : menu));
      const words = left.filter(word => /^[A-Za-z]{3,}$/.test(word) && !theirs.includes(word));
      if (words.length) wrong.push(`has English in it: ${[...new Set(words)].join(", ")}`);
    } else {
      const run = left.findIndex(
        (_, i) =>
          i + 4 <= left.length &&
          ` ${from.join(" ")} `.toLowerCase().includes(` ${left.slice(i, i + 4).join(" ")} `.toLowerCase()),
      );
      if (run >= 0) wrong.push(`has English in it: ${left.slice(run, run + 4).join(" ")}`);
    }
  }
  for (const { english: says, must } of language.terms ?? [])
    if (says.test(unkept(english)) && !must.test(bare))
      wrong.push(`doesn't use the word list's word for ${says.source}`);
  return wrong;
}

/** Everything wrong with one words file in a language, each as `folder:path what (what it says)`. */
export function wrongIn(
  folder: string,
  english: unknown,
  translated: unknown,
  inputs: Inputs,
  language: Language,
): string[] {
  const found = new Map<string, string>();
  const tell = (at: string, what: string, line: string) => {
    const fine = Object.keys(language.fine?.[`${folder}:${at}`] ?? {});
    if (!fine.some(part => what.includes(part)) && !found.has(at + what))
      found.set(at + what, `${folder}:${at} ${what} (${JSON.stringify(line)})`);
  };
  const compare = (from: unknown, to: unknown, at: string, given: readonly unknown[] = []) => {
    if (typeof from !== typeof to || Array.isArray(from) !== Array.isArray(to))
      return tell(at, "isn't the same kind of thing as in English", String(to));
    if (typeof from === "string") {
      if (at === "locale") return void (to === language.code || tell(at, "names another language", String(to)));
      for (const what of wrongWith(from, to as string, given, language)) tell(at, what, to as string);
    } else if (typeof from === "function") {
      for (const given of every(inputs.get(at) ?? []))
        compare(from(...given), (to as typeof from)(...given), at, given);
    } else if (typeof from === "object" && from !== null) {
      for (const key of new Set([...Object.keys(from), ...Object.keys(to as object)]))
        compare(
          (from as Record<string, unknown>)[key],
          (to as Record<string, unknown>)[key],
          at ? `${at}.${key}` : key,
        );
    }
  };
  compare(english, translated, "");
  return [...found.values()];
}

/** A language's column of the word list in docs/superpowers/languages.md (its first table, the one a computer can check). */
export function termsIn(doc: string, code: string): Term[] {
  const rows = doc
    .slice(doc.indexOf("| English | es |"))
    .split("\n\n")[0]!
    .split("\n")
    .map(row =>
      row
        .split("|")
        .slice(1, -1)
        .map(cell => cell.trim()),
    );
  const column = rows[0]!.indexOf(code);
  if (column < 1) return [];
  // A word, or its plural. A bracket holds an ending that changes, and stands for any: лент(а) is лента, ленту and лент.
  const form = (word: string) => {
    const [, start = word, ending] = /^(.*?)\((.*)\)$/.exec(word) ?? [];
    return /^[\p{Script=Latin}\p{Script=Cyrillic}]+$/u.test(start)
      ? `(?<!\\p{L})${start}${ending === undefined ? "(?:e?s|x)?(?!\\p{L})" : ""}`
      : start;
  };
  return rows.slice(2).map(row => ({
    english: new RegExp(`\\b${row[0]}s?\\b`, "i"),
    must: new RegExp(
      row[column]!.split(" / ")
        .map(words =>
          words
            .split(" ")
            .map(word => `(?=.*${form(word)})`)
            .join(""),
        )
        .join("|"),
      "isu",
    ),
  }));
}
