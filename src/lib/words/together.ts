/** Chinese and Japanese letters and signs, which stand with no space before them. Korean uses spaces. */
const LETTER = /^[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/;
/** Their signs, which have their own room after them. A letter there says nothing: 田中 joined the team in English too. */
const SIGN = /[\u3000-\u303f\uff00-\uffef]$/;
/** Where another language's sentence ends, before a name in their letters. */
const STOP = /[.:!?]$/;

/** Lines one after the other: with a space between them, or none where Chinese and Japanese have none. Empty ones are left out. */
export const together = (...lines: (string | number | false | null | undefined)[]) =>
  lines
    .filter(line => line || line === 0)
    .map(String)
    .reduce(
      (said, line) => said + (!said || SIGN.test(said) || (LETTER.test(line) && !STOP.test(said)) ? "" : " ") + line,
      "",
    );

/** What stands between two pieces on a page that `together` can't join, because one is a link or bold. */
export const gapIn = (locale: string) => (/^(ja|zh)/.test(locale) ? "" : " ");

/** A number with one decimal, the language's way: 4.5, or 4,5. */
export const tenths = (value: number, locale: string) =>
  value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** A percent the language's way: 12.5 makes "12.5%", or "12,5 %". */
export const percentOf = (value: number, locale: string) =>
  (value / 100).toLocaleString(locale, { style: "percent", maximumFractionDigits: 3 });
