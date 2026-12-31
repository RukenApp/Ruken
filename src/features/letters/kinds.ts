// What someone can write to Ruken about without an account, and what each kind needs. The page and the server read it here, so they ask for the
// same. Two of them are what a law lists: a private picture (47 U.S.C. 223a) and copying (17 U.S.C. 512), with its answer, put-back.

export const KINDS = [
  "private-picture",
  "copying",
  "put-back",
  "privacy",
  "police",
  "access",
  "security",
  "other",
] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (value: unknown): value is Kind => KINDS.some(kind => kind === value);

/** Each thing a form can ask for, in the order it asks, with the most it holds. */
export const FIELDS = { work: 2000, where: 2000, words: 4000, name: 100, email: 254, address: 300, phone: 40 } as const;
export type Field = keyof typeof FIELDS;
export const fieldNames = Object.keys(FIELDS) as Field[];

/** `needs` can't be left empty and `may` can. Each of `swears` has to be ticked. */
interface Shape {
  needs: readonly Field[];
  may?: readonly Field[];
  swears?: readonly Oath[];
}
export type Oath = "about_me" | "no_yes" | "not_allowed" | "truth" | "mistake" | "court";
const signed = ["name", "email", "address", "phone"] as const;
export const SHAPES = {
  "private-picture": { needs: ["where", "name", "email"], may: ["words"], swears: ["about_me", "no_yes"] },
  copying: { needs: ["work", "where", ...signed], may: ["words"], swears: ["not_allowed", "truth"] },
  "put-back": { needs: ["where", "words", ...signed], swears: ["mistake", "court"] },
  privacy: { needs: ["words", "email"] },
  police: { needs: ["words", "name", "email"], may: ["phone"] },
  access: { needs: ["words", "email"], may: ["where"] },
  security: { needs: ["words", "email"], may: ["where"] },
  other: { needs: ["words", "email"] },
} as const satisfies Record<Kind, Shape>;
export const shapeOf = (kind: Kind): Shape => SHAPES[kind];

/** What was typed, trimmed. One that isn't there is empty. */
export type Typed = Partial<Record<Field, string>>;

/** What is missing or wrong, by the field or the tick. Empty when it can go. */
export function faults(kind: Kind, typed: Typed, sworn: readonly string[]): (Field | Oath)[] {
  const { needs, swears = [] } = shapeOf(kind);
  return [
    ...needs.filter(field => !typed[field]?.trim() || (field === "email" && !looksLikeEmail(typed.email!))),
    ...swears.filter(oath => !sworn.includes(oath)),
  ];
}
const looksLikeEmail = (typed: string) =>
  /^[^\s@<>()[\],;:"\\]+@[^\s@<>()[\],;:"\\]+\.[^\s@<>()[\],;:"\\]+$/.test(typed.trim());

export interface NewLetter {
  kind: Kind;
  typed: Typed;
  sworn: Oath[];
}
/** What the page sent, or null when it isn't a whole message of its kind. */
export function readLetter({ kind, sworn = [], ...rest }: Record<string, unknown>): NewLetter | null {
  if (!isKind(kind) || !Array.isArray(sworn)) return null;
  const { needs, may = [], swears = [] } = shapeOf(kind),
    asks = [...needs, ...may];
  const typed: Typed = {};
  for (const [name, value] of Object.entries(rest)) {
    const field = asks.find(one => one === name);
    if (!field || typeof value !== "string" || value.length > FIELDS[field]) return null;
    // The database takes no NUL.
    const said = value.replaceAll("\0", "").trim();
    if (said) typed[field] = said;
  }
  if (faults(kind, typed, sworn as string[]).length || sworn.length !== swears.length) return null;
  return { kind, typed, sworn: [...swears] };
}

/** How long a private picture may stay up once somebody asked: the law's 48 hours. */
export const PICTURE_HOURS = 48;

/** The most business days something wrongly taken down may stay down after its answer came: the law's 14. A holiday only makes the real day later. */
export const PUT_BACK_DAYS = 14;
export function dueOf(kind: Kind, at: Date): Date | null {
  if (kind === "private-picture") return new Date(at.getTime() + PICTURE_HOURS * 3_600_000);
  if (kind !== "put-back") return null;
  const day = new Date(at);
  for (let left = PUT_BACK_DAYS; left > 0;) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() % 6) left--;
  }
  return day;
}

/** What can come of one: what was up came down, what was down went back, it stays as it was, or there was only something to answer. */
export const OUTCOMES = ["took_down", "put_back", "left", "answered"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const outcomesOf = (kind: Kind): readonly Outcome[] =>
  kind === "private-picture" || kind === "copying"
    ? ["took_down", "left"]
    : kind === "put-back"
      ? ["put_back", "left"]
      : ["answered"];

/** How long one is kept after its answer: three years for the kinds a court can ask about, and one for the rest. */
export const YEARS_KEPT = { long: 3, short: 1 } as const;
export const LONG_KEPT: readonly Kind[] = ["private-picture", "copying", "put-back", "police"];
