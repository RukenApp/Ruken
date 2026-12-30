// A made-up long language for the catalogue (plan, Slice 11.6 D). Opened with `&long` in its address, a story says every
// word of Ruken's with accents and as long as a real language can make it, so what spills or overlaps shows before there
// is a translation. Names, numbers and addresses stay as they are.
import { KEPT } from "../tests/support/kept.ts";

const ACCENTS: Record<string, string> = {
  a: "ä",
  e: "é",
  i: "ï",
  o: "ö",
  u: "ü",
  A: "Ä",
  E: "É",
  I: "Ï",
  O: "Ö",
  U: "Ü",
};
// As short in every one of the seven languages (Mes, Jour, 日, Год, Lun; Al menos 8 caracteres, Не менее 8 символов), and drawn in small boxes.
const SHORT = /^(?:Month|Day|Year|Mon|Tue|Wed|Thu|Fri|Sat|Sun|At least 8 characters)$/;
// How much longer other languages run (the short words grow most: "Save" is "Enregistrer").
const longer = (length: number) =>
  length <= 4 ? 1.9 : length <= 10 ? 1.6 : length <= 20 ? 1.5 : length <= 50 ? 1.4 : 1.3;

/** One line in the long language. `given` is what the line was handed, which stays as it is. */
export function long(line: string, given: readonly unknown[] = []): string {
  // Some files are made of another's words, which are long already.
  if (/[äéïöü]{2}/i.test(line)) return line;
  // A place on Ruken is no word.
  if (/^\/[\w/#?=&-]*$/.test(line)) return line;
  const same = [
    ...(given.flat().filter(one => typeof one === "string" && one !== "") as string[]),
    ...(line.match(KEPT) ?? []),
  ]
    .sort((a, b) => b.length - a.length)
    .map(one => one.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = line.split(new RegExp(`(${[...same, "[^\\p{L}\\s]+"].join("|")})`, "u"));
  const ours = parts
    .filter((_, i) => i % 2 === 0)
    .join("")
    .replace(/\s/g, "").length;
  let room = SHORT.test(line) ? 0 : Math.round(ours * longer(ours)) - ours;
  // Each word takes its share of the extra letters, as its vowels said twice or more.
  let left = ours;
  return parts
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(/\p{L}+/gu, word => {
            let extra = Math.round((room * word.length) / left);
            room -= extra;
            left -= word.length;
            const vowels = Math.max(1, (word.match(/[aeiou]/gi) ?? []).length);
            let at = 0;
            const said = word.replace(/[aeiou]/gi, vowel => {
              const more = Math.ceil(extra / (vowels - at++));
              extra -= more;
              return ACCENTS[vowel]! + ACCENTS[vowel.toLowerCase()]!.repeat(more);
            });
            return said + "ö".repeat(extra);
          }),
    )
    .join("");
}

/** A words file in the long language: every line of it, and every line its functions make. */
export function longWords<T>(words: T, given: readonly unknown[] = []): T {
  if (typeof words === "string") return long(words, given) as T;
  if (typeof words === "function")
    return ((...inputs: unknown[]) => longWords((words as (...inputs: unknown[]) => unknown)(...inputs), inputs)) as T;
  if (Array.isArray(words)) return words.map(one => longWords(one, given)) as T;
  if (typeof words !== "object" || words === null) return words;
  return Object.fromEntries(
    Object.entries(words).map(([key, one]) => [key, key === "locale" ? one : longWords(one, given)]),
  ) as T;
}

/** What the catalogue shows: English, or the long language when the address asks for it. */
export const shown = <T>(words: T): T => (new URLSearchParams(location.search).has("long") ? longWords(words) : words);
