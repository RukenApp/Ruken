// For the language files. English has one form for 1 and one for the rest, so en.ts says `n === 1`. Another language says
// each form it has: Russian is `counts(n, { one: "# игра", few: "# игры", many: "# игр", other: "# игры" })`.

export type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** Words for a number in a language: the form that number takes, with the number, written its way, in place of `#`. */
export function countsIn(locale: string) {
  const rules = new Intl.PluralRules(locale), written = new Intl.NumberFormat(locale);
  return (n: number, forms: Forms) => (forms[rules.select(n)] ?? forms.other).replaceAll("#", written.format(n));
}

/** A word that takes a count as it's written and as the number. English says the same for every number here, and another language may not. */
export type Counted = (shown: string, n: number) => string;
