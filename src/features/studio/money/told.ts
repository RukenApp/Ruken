import type { MoneyWords } from "../../../lib/words/money/index.ts";
import type { MoneyPageWords } from "../../../lib/words/moneypages/index.ts";
import type {
  LineQuestion,
  MoneyPage,
  SharesOnMoney,
  SharesWaiting,
  StatementPage,
} from "../../money/money.browser.ts";
import {
  lineTitle,
  moneyLede,
  moneyNotes,
  nothingYet,
  ownPart,
  partGoes,
  payCard,
  sharesStand,
  shareWaits,
  statementLede,
  statementSays,
  wayIn,
  type MoneyFormat,
} from "./written.ts";

// Money for the terminal: what the pages say, with every amount and day written out. Nothing here is anyone's id but a statement's.

const joined = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const askSays = ({ asker, handle, answer }: SharesOnMoney["asks"][number], { shares, statement }: MoneyWords) =>
  joined(
    shares.wants(asker ?? statement.left),
    handle && "@" + handle,
    answer === "yes" ? shares.saidYes : answer === "no" ? shares.saidNo : shares.wantsLine,
  );

/** What the reader asked about one thing, and the answers. */
const askedSays = (questions: readonly LineQuestion[], { ask }: MoneyWords, f: MoneyFormat) =>
  questions.flatMap(({ says, answer, answeredOn }) => [
    ask.yours(says),
    ...(answer !== null && answeredOn ? [ask.answered(f.day(answeredOn)), answer] : [ask.asked]),
  ]);

/** Money, as the page shows it: what waits for the reader and what is in the way first, then their own pay, then each studio. */
export function moneyTold(page: MoneyPage, w: MoneyWords, f: MoneyFormat) {
  const { pay, asks, studios, under18 } = page,
    bare = nothingYet(page),
    mine = ownPart(page, w, f),
    card = bare ? null : payCard(page, w, f);
  const none = pay?.state === "off" ? w.pay.off : { title: w.page.none, line: w.page.noneLine };
  return {
    says: [
      ...asks.filter(({ answer }) => answer === null).map(ask => askSays(ask, w)),
      ...(pay ? [moneyLede(page, w, f)] : []),
      ...(bare ? [none.title, none.line] : []),
      ...moneyNotes(page, w, f).map(({ says }) => says),
      ...(card ? [card.title, card.line] : []),
      ...(pay?.held ?? []).flatMap(({ cents, says, ask }) => [
        w.held.title(f.price(cents)),
        w.held.why(w.held.reasons[says]),
        ...(under18 ? [] : [w.held.line]),
        ...askedSays(ask?.questions ?? [], w, f),
      ]),
      ...(pay?.fake ?? []).map(({ cents, month }) => joined(f.monthYear(month), w.held.fake(f.price(cents)))),
    ],
    yours: mine && joined(mine.label, f.price(mine.cents), mine.way && wayIn(mine.way, w)),
    studios: bare
      ? []
      : studios.map(({ name, open, year, statements }) => ({
          name: name ?? w.statement.left,
          made: [
            ...open.map(({ month, cents, final }) =>
              joined(w.page.soFar(f.month(month)), f.price(cents), final && w.page.final(f.day(final))),
            ),
            ...(open.length ? [open.some(({ final }) => !final) ? w.page.poolLate : w.page.poolLater] : []),
            ...(year
              ? [joined(w.page.year(name ?? w.statement.left), f.price(year.cents), w.page.upTo(f.month(year.upTo)))]
              : []),
          ],
          statements: statements.map(one => ({
            id: one.id,
            says: joined(statementSays(one, w, f), f.price(one.cents)),
          })),
        })),
  };
}

/** One statement: its lines, its total, who got what, what of the reader's went back to the pool, and what the reader asked about each of them. The terminal gives each one a number to ask by. */
export function statementTold(page: StatementPage, w: MoneyWords, f: MoneyFormat) {
  const { statement: s } = w,
    studio = page.studio ?? s.left;
  const asked = (key: string) =>
    askedSays(
      page.questions.filter(({ line }) => line === key),
      w,
      f,
    );
  // Money that was held has no line of its own, and once somebody has looked it is on no other page.
  const written = new Set([...page.lines, ...page.people].map(({ key }) => key)),
    held = page.questions.filter(({ line }) => !written.has(line));
  return {
    title: s.tab(f.monthYear(page.month), studio),
    says: statementLede(page, w, f),
    made: s.made(studio),
    lines: page.lines.map(line => ({
      says: joined(lineTitle(line, w, f), f.price(line.cents)),
      why: line.says ?? null,
      asked: asked(line.key),
    })),
    total: joined(s.total(studio), f.price(page.cents)),
    shared: s.shared,
    below: page.cents < 0 ? s.below : null,
    fake: page.fake ? w.held.fake(f.price(page.fake)) : null,
    people: page.people.map(one => ({
      asked: asked(one.key),
      says: joined(
        s.person(one.you ? s.you(one.name ?? s.left) : (one.name ?? s.left), f.percent(one.percent)),
        f.price(one.cents),
        partGoes(one, !!page.paid, w),
      ),
    })),
    held: held.length ? { title: w.ask.heldMoney, asked: askedSays(held, w, f) } : null,
    mayAsk: page.mayAsk,
  };
}

/** Who shares each studio's money, why anyone's share waits, and every ask that names the reader. No amount. */
export function sharesTold({ asks, studios }: SharesWaiting, w: MoneyPageWords, f: MoneyFormat) {
  const {
    shares,
    statement: { left },
    answer,
  } = w;
  return {
    asks: asks.map(ask => askSays(ask, w)),
    studios: studios.map(studio => ({
      name: studio.name ?? left,
      people: studio.people.map(({ name, you, percent, next, asked }, at) => {
        const after = asked ?? next,
          who = you ? shares.you : (name ?? left),
          why = studio.waits[at];
        return joined(
          percent || !after ? who : shares.fresh(who),
          percent && percent !== after ? answer.from(f.percent(percent), f.percent(after)) : f.percent(after),
          why && shareWaits(why, name, w),
        );
      }),
      says: [
        ...(studio.ask
          ? [
              shares.asked(f.list(studio.ask.waitsFor.map(name => name ?? left))),
              ...(studio.ask.stuck ? [answer.stuck] : []),
            ]
          : []),
        sharesStand(studio, w, f),
        ...(studio.ended && !studio.ask ? [shares.ended] : []),
      ],
    })),
  };
}
