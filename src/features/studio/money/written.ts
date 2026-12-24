import { localeOf, makeFormat } from "../../../lib/words/format.ts";
import type { MoneyWords } from "../../../lib/words/money/index.ts";
import type { MoneyPage, StatementPage, WayEnd } from "../../money/money.browser.ts";

/** Amounts, days and months as the money pages write them. A payday is a day already, so no time zone may move it. */
export function moneyFormat(language: string) {
  const place = { language, country: "US" }, locale = localeOf(place), { price } = makeFormat(place);
  const date = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    return (day: string) => format.format(new Date(day));
  };
  // A minus as it is printed. A hyphen is easy to miss.
  const dollars = (cents: number) => price(cents, "USD").replace("-", "−");
  return {
    price: dollars,
    /** A round amount: "$25". */
    round: (cents: number) => dollars(cents).replace(/\.00$/, ""),
    day: date({ month: "long", day: "numeric" }), dayYear: date({ dateStyle: "long" }), month: date({ month: "long" }), monthYear: date({ month: "long", year: "numeric" }),
    percent: (percent: number) => new Intl.NumberFormat(locale, { style: "percent" }).format(percent / 100),
    list: (names: readonly string[]) => new Intl.ListFormat(locale).format(names),
  };
}
export type MoneyFormat = ReturnType<typeof moneyFormat>;

export const wayIn = ({ kind, last4 }: WayEnd, { ways }: MoneyWords) => (kind === "bank" ? ways.bank : ways.wallet)(last4);

const HOUR = 3600;
/** What a statement calls one of its lines, and what it says when it is opened. */
export function lineWords({ key, sales = 0, seconds = 0, fans = 0, says, aboutPeriod, percents = [] }: StatementPage["lines"][number],
  { statement: { lines, more } }: MoneyWords, { percent, monthYear, list }: MoneyFormat): { title: string; more?: string } {
  const kind = key.split(":")[0] as keyof typeof lines;
  switch (kind) {
    case "sales": return { title: lines.sales(sales) };
    case "ruken": return { title: lines.ruken(list(percents.map(percent))), more: more.ruken };
    // Under an hour is an hour: there is money for it.
    case "pool": return { title: lines.pool(Math.max(1, Math.round(seconds / HOUR))), more: more.pool };
    case "fans": return { title: lines.fans(fans), more: more.fans };
    case "fix": return { title: lines.fix(aboutPeriod ? monthYear(aboutPeriod) : ""), more: says };
    default: return { title: lines[kind], more: more[kind] };
  }
}

/** The one card on top: what is in the way of someone's pay, and the word on the button that helps. Null when nothing is. */
export function payCard({ pay, leastCents }: Pick<MoneyPage, "pay" | "leastCents">, { pay: w }: MoneyWords, { price, round, day }: MoneyFormat): { title: string; line: string; go?: string } | null {
  if (!pay) return null;
  const { state, cents, way, days, refusedOn, onlyWay, unchecked, fixTax } = pay, owed = price(Math.abs(cents));
  switch (state) {
    // The empty page says these two itself, and the first tile says the last one.
    case "off": case "nothing": case "ready": return null;
    case "owes": return { title: w.owes.title, line: w.owes.line(owed) };
    case "bank-no": {
      const no = w["bank-no"], on = refusedOn ? day(refusedOn) : "";
      return way?.kind === "usdc" ? { title: no.wallet(on), line: no.walletLine(owed), go: no.go } : { title: no.bank(on), line: no.bankLine(owed), go: no.go };
    }
    case "confirm": return { ...w.confirm, line: onlyWay ? w.confirm.firstLine : w.confirm.line };
    case "check-no": return unchecked ? { title: w[state].first, line: w[state].firstLine, go: w[state].firstGo } : w[state];
    case "tax": return fixTax ? { title: w.tax.fix, line: w.tax.fixLine, go: w.tax.fixGo } : w.tax;
    case "next-time": {
      const { title, small, unsure, line } = w[state];
      return days && { title: days.after ? (cents < leastCents ? small : title)(day(days.after)) : unsure, line: line(day(days.next)) };
    }
    case "small": return { title: w.small.title(round(leastCents)), line: w.small.line(owed) };
    default: return w[state];
  }
}

/** Whether there is nothing to show yet: nothing made, nothing owed and no statement. */
export const isEmpty = ({ pay, studios }: MoneyPage) => !!pay && !pay.cents && !pay.last && !pay.held.length && !pay.fake.length
  && studios.every(({ statements, open }) => !statements.length && open.every(({ cents }) => !cents));

/** The page's `data-state`. */
export function moneyState(page: MoneyPage | null): "nothing" | "coming" | "owed" | "paused" | "failed" {
  if (!page) return "failed";
  if (!page.pay || page.pay.state === "off" || isEmpty(page)) return "nothing";
  return page.paused ? "paused" : page.pay.coming ? "coming" : "owed";
}
