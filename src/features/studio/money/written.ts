import { localeOf, makeFormat } from "../../../lib/words/format.ts";
import type { MoneyWords } from "../../../lib/words/money/index.ts";
import type {
  EarnedLine,
  AskedLine,
  MoneyPage,
  SharesOnMoney,
  StatementPage,
  StudioMoney,
  Waits,
  WayEnd,
} from "../../money/money.browser.ts";
import { together } from "../../../lib/words/together.ts";

/** Amounts, days and months as the money pages write them. A payday is a day already, so no time zone may move it. */
export function moneyFormat(language: string) {
  const place = { language, country: "US" },
    locale = localeOf(place),
    { price } = makeFormat(place);
  const date = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    return (day: string) => format.format(new Date(day));
  };
  // A minus as it is printed. A hyphen is easy to miss.
  const dollars = (cents: number) => price(cents, "USD").replace("-", "−");
  return {
    price: dollars,
    /** A round amount: "$25". */
    round: (cents: number) => dollars(cents).replace(/[.,]00(?=\D*$)/, ""),
    day: date({ month: "long", day: "numeric" }),
    dayYear: date({ dateStyle: "long" }),
    month: date({ month: "long" }),
    monthYear: date({ month: "long", year: "numeric" }),
    percent: (percent: number) => new Intl.NumberFormat(locale, { style: "percent" }).format(percent / 100),
    list: (names: readonly string[]) => new Intl.ListFormat(locale).format(names),
  };
}
export type MoneyFormat = ReturnType<typeof moneyFormat>;

export const wayIn = ({ kind, last4 }: WayEnd, { ways }: MoneyWords) =>
  (kind === "bank" ? ways.bank : ways.wallet)(last4);

const HOUR = 3600;
/** What a statement calls one of its lines, and what it says when it is opened. */
export function lineWords(
  { key, sales = 0, seconds = 0, fans = 0, says, aboutPeriod, percents = [], creators }: StatementPage["lines"][number],
  { statement: { lines, more }, pool }: MoneyWords,
  { percent, monthYear, list, price }: MoneyFormat,
): { title: string; more?: string } {
  const kind = key.split(":")[0] as keyof typeof lines;
  switch (kind) {
    case "sales":
      return { title: lines.sales(sales) };
    case "ruken":
      return { title: lines.ruken(list(percents.map(percent))), more: more.ruken };
    // Under an hour is an hour: there is money for it.
    case "pool":
      return { title: lines.pool(Math.max(1, Math.round(seconds / HOUR))), more: more.pool };
    case "fans":
      return { title: lines.fans(fans), more: more.fans };
    case "creators":
      return {
        title: creators
          ? lines.creators(
              percent(creators.percent),
              price(creators.games.reduce((sum, game) => sum + game.madeCents, 0)),
            )
          : pool.title,
        more: more.creators,
      };
    case "fix":
      return { title: lines.fix(aboutPeriod ? monthYear(aboutPeriod) : ""), more: says };
    default:
      return { title: lines[kind], more: more[kind] };
  }
}

/** A line with its game. Two games can each have a line of the same name, so whoever asks about one, answers or reads the answer sees which. */
export const lineTitle = (line: StatementPage["lines"][number], words: MoneyWords, f: MoneyFormat) =>
  [lineWords(line, words, f).title, line.game].filter(Boolean).join(" · ");

/** The one card on top: what is in the way of someone's pay, and the word on the button that helps. Null when nothing is. */
export function payCard(
  { pay, leastCents }: Pick<MoneyPage, "pay" | "leastCents">,
  { pay: w }: MoneyWords,
  { price, round, day }: MoneyFormat,
): { title: string; line: string; go?: string } | null {
  if (!pay) return null;
  const { state, cents, way, days, refusedOn, onlyWay, unchecked, fixTax } = pay,
    owed = price(Math.abs(cents));
  switch (state) {
    // The empty page says these two itself, and the first tile says the last one.
    case "off":
    case "nothing":
    case "ready":
      return null;
    case "owes":
      return { title: w.owes.title, line: w.owes.line(owed) };
    case "bank-no": {
      const no = w["bank-no"],
        on = refusedOn ? day(refusedOn) : "";
      return way?.kind === "usdc"
        ? { title: no.wallet(on), line: no.walletLine(owed), go: no.go }
        : { title: no.bank(on), line: no.bankLine(owed), go: no.go };
    }
    case "confirm":
      return { ...w.confirm, line: onlyWay ? w.confirm.firstLine : w.confirm.line };
    case "check-no":
      return unchecked ? { title: w[state].first, line: w[state].firstLine, go: w[state].firstGo } : w[state];
    case "tax":
      return fixTax ? { title: w.tax.fix, line: w.tax.fixLine, go: w.tax.fixGo } : w.tax;
    case "next-time": {
      const { title, small, unsure, line } = w[state];
      return (
        days && {
          title: days.after ? (cents < leastCents ? small : title)(day(days.after)) : unsure,
          line: line(day(days.next)),
        }
      );
    }
    case "small":
      return { title: w.small.title(round(leastCents)), line: w.small.line(owed) };
    default:
      return w[state];
  }
}

/** Whether there is nothing to show yet: nothing made, nothing owed and no statement. */
export const isEmpty = ({ pay, studios }: MoneyPage) =>
  !!pay &&
  !pay.cents &&
  !pay.last &&
  !pay.held.length &&
  !pay.fake.length &&
  studios.every(({ statements, open }) => !statements.length && open.every(({ cents }) => !cents));

/** Nobody can be paid, or there is nothing to show yet. Then no amount is shown. */
export const nothingYet = (page: MoneyPage) => page.pay?.state === "off" || isEmpty(page);

/** The line under Money's title. */
export const moneyLede = ({ pay, under18, leastCents }: MoneyPage, { page: w }: MoneyWords, { round }: MoneyFormat) =>
  pay?.state === "off" ? w.off(round(leastCents)) : under18 ? w.young : w.line(round(leastCents));

/** What is owed to the reader, or their last pay when nothing newer is. */
export function ownPart(
  page: MoneyPage,
  { page: w }: MoneyWords,
  { day }: MoneyFormat,
): { label: string; cents: number; way: WayEnd | null } | null {
  if (!page.pay || nothingYet(page)) return null;
  const { state, cents, coming, last, way } = page.pay;
  if (cents > 0) return { label: coming ? w.coming(day(coming)) : w.waiting, cents, way: coming ? way : null };
  return (
    last && {
      label: !last.on ? (state === "in-flight" ? w.waiting : w.sent) : (last.arrived ? w.paid : w.coming)(day(last.on)),
      cents: last.cents,
      way: last.way,
    }
  );
}

/** What holds up everyone's pay, statements that can't be shown, and a payday that isn't the 15th. */
export function moneyNotes(
  page: MoneyPage,
  { page: w }: MoneyWords,
  { day, month }: MoneyFormat,
): { says: string; late?: boolean }[] {
  const { paused, under18, late, missing, pay } = page,
    coming = pay?.coming;
  return [
    ...(paused && !under18 && !nothingYet(page) ? [{ says: w.paused }] : []),
    ...(late ? [{ says: w.late(month(late)), late: true }] : []),
    ...(pay?.overdue ? [{ says: w.overdue }] : []),
    ...(missing.length ? [{ says: w.missing(missing.length) }] : []),
    ...(coming && !coming.endsWith("-15") ? [{ says: w.moved(day(coming)) }] : []),
  ];
}

/** A statement's month, and what became of the reader's part of it. */
export const statementSays = (
  { month, mine, paidOn }: StudioMoney["statements"][number],
  { statements: w }: MoneyWords,
  { day, monthYear }: MoneyFormat,
) =>
  mine === "paid" && paidOn
    ? w.paid(monthYear(month), day(paidOn))
    : w[mine === "paid" ? "final" : mine](monthYear(month));

/** When a statement was final, and when the reader's part of it came or comes. */
export const statementLede = (
  { finalOn, paid, coming, overdue }: StatementPage,
  { statement: w }: MoneyWords,
  { day }: MoneyFormat,
) =>
  together(
    finalOn && w.final(day(finalOn)),
    paid ? w.paid(day(paid)) : coming && w.coming(day(coming)),
    overdue && w.overdue,
  );

/** Why the share of someone else waits. */
export const shareWaits = (why: NonNullable<Waits>, name: string | null, { others, statement: { left } }: MoneyWords) =>
  (why === "no-way" ? others.noWay : others.waits)(name ?? left);

/** Where someone's part of a statement went, goes, or why it waits. */
export function partGoes(
  { name, way, mine, waits }: StatementPage["people"][number],
  paid: boolean,
  words: MoneyWords,
): string {
  const { statement: w } = words;
  if (waits) return shareWaits(waits, name, words);
  return [
    way && (way.kind === "bank" ? (paid ? w.paidBank : w.toBank) : paid ? w.paidWallet : w.toWallet)(way.last4),
    mine && w[mine],
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Why a question about a line wasn't kept: how many days there are to ask, and how many questions fit in one. */
export const askProblem = (why: Exclude<AskedLine, "sent">, { ask }: MoneyWords, days: number, most: number) =>
  why === "asked" ? ask.asked : why === "late" ? ask.late(days) : ask.many(most);

/** Nobody but the maker shares their money. */
export const isAlone = ({ yours, people }: SharesOnMoney["studios"][number]) =>
  yours && people.length === 1 && people[0]!.you;

/** Whether a studio's shares stand, wait for an answer or start later. */
export function sharesStand(
  studio: SharesOnMoney["studios"][number],
  { shares: w }: MoneyWords,
  { day }: MoneyFormat,
): string {
  const starts = studio.from && day(studio.from + "-01");
  if (studio.ask) return starts ? w.both(starts) : w.oldStay;
  return starts ? w.soon(starts) : isAlone(studio) ? w.alone : w.agreed;
}

/** The page's `data-state`. */
export function moneyState(page: MoneyPage | null): "nothing" | "coming" | "owed" | "paused" | "failed" {
  if (!page) return "failed";
  if (!page.pay || nothingYet(page)) return "nothing";
  return page.paused ? "paused" : page.pay.coming ? "coming" : "owed";
}

export function earnedTitle({ players, source, game, studio }: EarnedLine, { earned, pool, statement }: MoneyWords) {
  const count = players === "few" ? pool.few : pool.players(players);
  return source === "players-back" || source === "players-again"
    ? earned[source](count)
    : [game ?? pool.game, studio ?? statement.left, earned[source], earned.brought(count)].join(" · ");
}
