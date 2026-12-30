import names from "./library/names.json" with { type: "json" };

/** A language a maker can add to their game's page: every one a game can be in but English, which their own words are. */
export type LanguageCode = keyof typeof names;
export const isLanguage = (value: unknown): value is LanguageCode =>
  typeof value === "string" && Object.hasOwn(names, value);
/** What a language calls itself, such as Français. A code from before stays a code. */
export const nativeName = (code: string) => (isLanguage(code) ? names[code] : code);
/** Each language by its own name, with its English one, in the order a maker sees them. */
export const allLanguages = (Object.keys(names) as LanguageCode[]).map(code => ({ code, name: names[code] }));
/** The English name, for staff and for whoever types it in the search: "French". */
export const englishName = (code: string) => new Intl.DisplayNames("en", { type: "language" }).of(code) ?? code;

const TRADITIONAL = ["hant", "tw", "hk", "mo"];
/**
 * The languages a person reads that a game's page could be in, the one they want most first. It stops at English, because every page is in
 * that already. `wanted` is in the person's order, as the browser sends it.
 */
export function codesFor(wanted: readonly string[]): LanguageCode[] {
  const found = new Set<LanguageCode>();
  for (const tag of wanted) {
    const [base = "", ...parts] = tag.trim().toLowerCase().split(/[-_]/);
    if (base === "en") break;
    const code =
      base === "pt"
        ? "pt-BR"
        : base !== "zh"
          ? base
          : !parts.includes("hans") && parts.some(part => TRADITIONAL.includes(part))
            ? "zh-Hant"
            : "zh-Hans";
    if (isLanguage(code)) found.add(code);
  }
  return [...found];
}
