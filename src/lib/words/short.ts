// Feed counts need no release dates or maker words.
export function shortCount(locale: string) {
  const format = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  return (value: number) => format.format(value).replace(/K$/, "k");
}
