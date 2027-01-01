import type { IconName } from "../../../lib/ui/icons.ts";
import type { MoneyPageWords } from "../../../lib/words/moneypages/index.ts";
import type { Show } from "../../gethelp/gethelp.browser.ts";
import type { MoneyNews } from "../../money/money.browser.ts";
import { lineTitle, type MoneyFormat } from "./written.ts";

// Money in the Studio inbox. The server writes each row, so the inbox loads none of Money's words.

/** One row. `at` is null when nobody knows since when. `needs` is the word on what waits for the reader, and null for news. `face` is whoever asks, in place of an icon. */
export interface MoneyNotice {
  id: string;
  kind: "money";
  at: string | null;
  fresh: boolean;
  title: string;
  line: string | null;
  needs: string | null;
  href: string;
  icon: IconName;
  face: string | null;
  /** Their photo. Money's own rows don't know it yet. */ photo: string | null;
}
type Row = Pick<MoneyNotice, "title" | "href"> & Partial<Pick<MoneyNotice, "line" | "needs" | "icon" | "face">>;

const MONEY = "/studio/money",
  PAY = MONEY + "/pay",
  statement = (id: string) => `${MONEY}/statements/${id}`,
  shares = (id: string) => `${MONEY}/shares/${id}`;

function aboutOf(about: Extract<MoneyNews, { kind: "answer" }>["about"], w: MoneyPageWords, f: MoneyFormat) {
  if (about === "held") return w.ask.heldMoney;
  return "line" in about
    ? lineTitle(about.line, w, f)
    : w.statement.person(about.name ?? w.statement.left, f.percent(about.percent));
}

function rowOf(one: MoneyNews, words: MoneyPageWords, f: MoneyFormat): Row {
  const {
    inbox: w,
    statement: { left },
  } = words;
  switch (one.kind) {
    case "pool":
      return {
        title: w.pool(one.name ?? left),
        line: w.sharesLine,
        needs: w.look,
        href: MONEY + "/creators/" + one.id,
        face: one.name ?? left,
      };
    case "earned":
      return {
        title: w.earned(f.month(one.month)),
        line: f.price(one.cents),
        href: "/studio/creator/earned/" + one.month,
      };
    case "creator-answer":
      return { title: w.answer, line: w.earned(f.month(one.month)), href: "/studio/creator/earned/" + one.month };
    case "final":
      return {
        title: w.final(f.month(one.month)),
        line: w.made(one.studio ?? left, f.price(one.cents)),
        href: statement(one.statement),
      };
    case "paid":
      return {
        title: w.paid(f.price(one.cents)),
        line: one.way ? (one.way.kind === "bank" ? w.paidBank : w.paidWallet)(one.way.last4) : null,
        href: MONEY,
      };
    case "no":
      return {
        title: one.way === "bank" ? w.bankNo : w.walletNo,
        line: one.cents > 0 ? w.noLine(f.price(one.cents)) : w.noNext,
        needs: w.fix,
        href: PAY,
        icon: "info",
      };
    case "changed":
      return {
        title: w.changed,
        line: one.now ? (one.now.kind === "bank" ? w.changedBank : w.changedWallet)(one.now.last4) : null,
        href: PAY,
        icon: "info",
      };
    case "confirm":
      return { title: w.confirm, line: w.confirmLine, needs: w.look, href: PAY, icon: "info" };
    case "tax":
      return { title: w.tax, line: w.taxLine, needs: w.fix, href: MONEY + "/tax", icon: "info" };
    case "held":
      return { title: w.held(f.price(one.cents)), href: MONEY };
    case "held-paid":
      return { title: w.heldPaid(f.price(one.cents)), href: MONEY };
    case "held-fake":
      return { title: (one.creator ? words.held.creatorFake : w.heldFake)(f.price(one.cents)), href: MONEY };
    case "shares":
      return {
        title: w.shares(one.name ?? left),
        line: w.sharesLine,
        needs: w.look,
        href: shares(one.ask),
        face: one.name ?? left,
      };
    case "agreed":
      return {
        title: w.agreed,
        line: w.agreedLine(one.studio ?? left, f.day(one.from + "-01")),
        href: shares(one.ask),
        icon: "check",
      };
    case "answer":
      return {
        title: w.answer,
        line: w.about(f.month(one.month), aboutOf(one.about, words, f)),
        href: statement(one.statement),
      };
  }
}

export const moneyNotice = (one: MoneyNews, w: MoneyPageWords, f: MoneyFormat): MoneyNotice => ({
  line: null,
  needs: null,
  icon: "coin",
  face: null,
  photo: null,
  ...rowOf(one, w, f),
  id: `${one.kind}:${one.id}`,
  kind: "money",
  at: one.at && one.at.toISOString(),
  fresh: one.fresh,
});

/** Those that belong under one of the inbox's three filters. */
export const shownUnder = (show: Show, notices: MoneyNotice[]) =>
  notices.filter(({ needs }) => show === "everything" || (needs !== null) === (show === "needs"));
