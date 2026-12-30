import type { MoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { dayOf, dollars, monthOf } from "../views.ts";
import { ASK_WORDS, type AskRow } from "./asks.browser.ts";
import { fixWords } from "./fixes.browser.ts";
import { switchWords } from "./set-up.browser.ts";

// What the card of an ask says for each kind of ask. AskCard.svelte draws it.

interface Said {
  words: StaffWords;
  desk: MoneyDeskWords;
  locale: string;
}

/** The two answers of an ask, and what a yes does. */
export function answersOf(ask: AskRow, { words, desk, locale }: Said) {
  const { asks } = desk.two;
  if (ask.kind === "money_hold_fake" && ask.held?.pay) return { ...asks.hold_fake, does: desk.hold.creatorFake };
  if (ask.kind === "money_fix") return fixWords(ask.fix, desk, locale);
  if (ask.kind === "money_payday") return { ...asks.payday, does: asks.payday.does(dayOf(ask.day, locale)) };
  return { ...words.secondYes.asks, ...asks }[ASK_WORDS[ask.kind]];
}

/** Who asks for what. */
export function askSaid(ask: AskRow, { words, desk, locale }: Said) {
  const w = words.secondYes,
    { asks } = desk.two,
    by = ask.mine ? w.mine : w.by(ask.by ?? words.shell.left),
    about = ask.about.name ?? words.shell.left,
    amount = "cents" in ask ? dollars(ask.cents, locale) : "";
  switch (ask.kind) {
    case "refund":
      return w.asks.refund.ask(by, amount, about);
    case "ai_limit":
      return w.asks.ai_limit.ask(by, amount);
    case "ban":
      return w.asks.for_good.ask(by, about);
    case "money_give_back":
      return asks.give_back.ask(by, about, amount);
    case "money_fix":
      if (ask.fix.maker) return asks.fix.ask(by, about, amount);
      return ask.cents ? asks.fix_books.ask(by, amount) : asks.settle.ask(by);
    case "money_hold_fake":
      return ask.held?.pay ? desk.hold.creatorAsk(by, about, amount) : asks.hold_fake.ask(by, about, amount);
    case "money_hold_paid":
      return asks[ASK_WORDS[ask.kind]].ask(by, about, amount);
    case "money_said":
      return asks.coinflow_said.ask(by, about, amount);
    case "money_cash_out":
      return asks.cash_out.ask(by, amount);
    case "money_way":
      return asks.way.ask(by);
    case "money_payday":
      return asks.payday.ask(by, amount, ask.n);
    case "money_final":
      return asks.month.ask(by, monthOf(ask.month + "-15", locale));
    default:
      return { ...w.asks, ...asks }[ask.kind].ask(by);
  }
}

/** What happened once somebody said yes. */
export function yesSaid(ask: AskRow, { words, desk, locale }: Said) {
  switch (ask.kind) {
    case "refund":
      return words.refund.done(dollars(ask.cents, locale));
    case "ai_limit":
      return words.ai.limit.saved;
    case "ban":
      return words.standing.banned;
    case "money_give_back":
      return desk.disputes.giving;
    case "money_fix":
      return ask.fix.maker ? desk.fix.done(monthOf(ask.fix.month + "-15", locale)) : desk.fix.booksDone;
    case "money_said":
      return desk.payday.lost.done;
    case "money_cash_out":
      return desk.cashOut.sent(dollars(ask.cents, locale));
    case "money_way":
      return desk.cashOut.where.saved;
    case "money_hold_paid":
      return desk.hold.paid;
    case "money_hold_fake":
      return ask.held?.pay ? desk.hold.creatorDone : desk.hold.faked;
    case "money_payday":
      return desk.payday.approved(dayOf(ask.day, locale));
    case "money_final":
      return desk.close.saidYes(monthOf(ask.month + "-15", locale));
    default:
      return words.setUp.isOn(switchWords(words, desk)[ask.kind].title);
  }
}
