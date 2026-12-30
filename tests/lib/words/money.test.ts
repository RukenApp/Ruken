// The money words are complete before any money page is built (spec 2026-12-22 slice 10), so each unit finds its own here.
import { expect, it } from "bun:test";
import { words as en } from "../../../src/lib/words/en.ts";
import { pickMoneyWords } from "../../../src/lib/words/money/index.ts";
import { pickMoneyPageWords } from "../../../src/lib/words/moneypages/index.ts";
import { pickMoneyDeskWords } from "../../../src/lib/words/moneydesk/index.ts";

const money = pickMoneyPageWords(),
  desk = pickMoneyDeskWords();

type Leaf = { at: string; value: string | ((...inputs: unknown[]) => string) };
const leaves = (value: unknown, at: string): Leaf[] =>
  typeof value !== "object" || value === null
    ? [{ at, value: value as Leaf["value"] }]
    : Object.entries(value).flatMap(([key, inner]) => leaves(inner, `${at}.${key}`));
/** Every word as it's read, with "value0", "value1" and so on where it takes something. */
const read = (value: unknown, at: string) =>
  leaves(value, at).map(leaf => {
    const inputs =
      typeof leaf.value === "string" ? [] : Array.from({ length: leaf.value.length }, (_, i) => "value" + i);
    return { at: leaf.at, inputs, text: typeof leaf.value === "string" ? leaf.value : leaf.value(...inputs) };
  });
const makers = read(money, "money"),
  staff = read(desk, "moneydesk");

it("gives English for a language they lack, and stays out of the words every page loads", () => {
  expect(pickMoneyWords("zz")).toBe(pickMoneyWords());
  expect(pickMoneyPageWords("zz")).toBe(money);
  expect(pickMoneyDeskWords("zz")).toBe(desk);
  for (const key of ["statement", "shares", "payday", "cashOut"]) expect(en).not.toHaveProperty(key);
});

it("keeps secondary pages out of the money and statement words", () => {
  const core = pickMoneyWords();
  for (const group of ["sure", "join", "split", "inbox", "computer", "leaving", "testForm"])
    expect(core).not.toHaveProperty(group);
  expect(core.shares).not.toHaveProperty("edit");
});

it("leaves no word empty and drops no value it is given", () => {
  for (const { at, inputs, text } of [...read(pickMoneyWords(), "money"), ...makers, ...staff]) {
    expect(text.trim(), at).not.toBe("");
    for (const input of inputs) expect(text, at).toContain(input);
  }
});

it("counts one thing as one", () => {
  const { lines } = money.statement;
  expect([lines.sales(1), lines.sales(214), lines.pool(1), lines.fans(1), lines.fans(2)]).toEqual([
    "Extras sold · 1 sale",
    "Extras sold · 214 sales",
    "Makers' pool · from members who played 1 hour",
    "Bring a fan · 1 fan",
    "Bring a fan · 2 fans",
  ]);
  expect([money.fans.ended(1), money.fans.ended(2)]).toEqual([
    "Still counting · 1 fan's 12 months ended",
    "Still counting · 2 fans' 12 months ended",
  ]);
  expect([desk.payday.yesAsk("$30.00", 1), desk.payday.yesAsk("$18,900", 1204)]).toEqual([
    "Pay $30.00 to 1 person?",
    "Pay $18,900 to 1,204 people?",
  ]);
  expect([desk.close.closed("November", 1), desk.close.closed("November", 38)]).toEqual([
    "November is closed. 1 statement is final.",
    "November is closed. 38 statements are final.",
  ]);
  expect([desk.who.waits(1, "$40.00"), desk.who.waits(5, "$210.00")]).toEqual([
    "This person is owed $40.00. It waits for them.",
    "These 5 are owed $210.00 in all. It waits for them.",
  ]);
});

it("has a card for the person and a reason for staff in every state a pay can be in", () => {
  const states = [
    "off",
    "suspended",
    "in-flight",
    "owes",
    "nothing",
    "under-18",
    "no-way",
    "bank-no",
    "confirm",
    "checking",
    "check-no",
    "tax",
    "next-time",
    "small",
    "pay-no",
    "ready",
  ];
  expect(Object.keys(money.pay)).toEqual(states);
  expect(Object.keys(desk.who.why)).toEqual(states);
});

it("tells someone whose bank or wallet came too late that this payday pays nothing", () => {
  const late = money.pay["next-time"];
  expect([late.title("January 15"), late.small("January 15"), late.line("December 15")]).toEqual([
    "You're paid from January 15",
    "Your next payday is January 15",
    "Your bank or wallet came too late for December 15. Your money is safe.",
  ]);
  expect(money.ways.set("December 15", "cash to your bank", "January 15")).toBe(
    "December 15 is already set: cash to your bank. A change now starts on January 15.",
  );
});

it("never tells someone who wasn't checked that a check failed", () => {
  const { first, firstLine, firstGo } = money.pay["check-no"];
  expect([first, firstGo, desk.who.notChecked]).toEqual([
    "One more thing: Coinflow checks who you are",
    "Open the form",
    "Coinflow hasn't checked who they are yet",
  ]);
  for (const text of [first, firstLine, desk.who.notChecked]) expect(text).not.toMatch(/couldn't|again/);
});

it("says a second person is needed only in lines an owner alone never reads", () => {
  const { alone, needs } = desk.two;
  expect([needs, alone]).toEqual([
    "A second person must say yes.",
    'Nobody else on staff can say yes to this, so your yes is enough. The record marks it "done alone".',
  ]);
  const both = {
    month: desk.close.line,
    give: desk.disputes.giveLine,
    held: desk.hold.line,
    safe: desk.hold.safe,
    pay: desk.hold.payLine,
    fake: desk.hold.fakeLine,
    cashOut: desk.cashOut.line,
    lost: desk.payday.lost.write,
  };
  for (const { at, text } of read(both, "alone")) expect(text, at).not.toMatch(/second|two people/i);
});

it("says what to do about each thing the books couldn't take in, and never to fix one that only waits", () => {
  const { why, todo } = desk.ruken.odd;
  expect(Object.keys(todo)).toEqual(Object.keys(why));
  expect(todo.fee).toBe("Wait for it. Don't add a fix line.");
});

it("speaks of no bank, wallet, tax form or Coinflow while nobody can be paid", () => {
  const shown = read(
    {
      off: money.page.off,
      none: money.page.none,
      pay: money.pay.off,
      ask: money.answer,
      home: money.home.none,
      fans: money.fans,
      join: money.join,
      split: money.split,
      desk: desk.off,
    },
    "off",
  );
  for (const { at, text } of shown) expect(text, at).not.toMatch(/Coinflow|USDC|\bbank|wallet|tax form|shows up here/i);
  expect(money.answer.today).toBe("Nobody pays yet: Ruken is free until launch.");
  // Money shows both of these at once, so only the first says that nobody pays.
  expect(money.pay.off.line).toBe("From launch, you earn when members buy your extras or play your games.");
  expect([money.page.off("$25"), money.split.today, desk.off]).toEqual([
    "Nobody pays yet: Ruken is free until launch. From launch, statements are final from the 10th, and we pay from the 15th, once you're owed $25. Only you, people with a share and the people at Ruken who need it see this.",
    "Nobody pays yet: Ruken is free until launch. This is how it works from launch.",
    "Nobody pays on Ruken yet, so there's nothing to press here.",
  ]);
});

it("tells others in a split nothing but that a share waits", () => {
  expect(Object.keys(money.others)).toEqual(["noWay", "waits"]);
  expect([money.others.noWay("Leo"), money.others.waits("Leo")]).toEqual([
    "waits until Leo adds a bank or wallet",
    "Leo's share waits",
  ]);
});

it("uses the words the spec proposed", () => {
  const { lines, more } = money.statement;
  expect([
    money.page.late("November"),
    `${money.pay["under-18"].title} ${money.pay["under-18"].line}`,
    money.leaving.young,
    money.add.yes,
    money.pay.confirm.title,
    money.leaving.owed("$353.04"),
    money.leaving.noWay,
    money.leaving.ifNo,
    lines.fees,
    lines["fan-back"],
    lines.dispute,
    lines["dispute-back"],
    lines.fix("October"),
    lines.pool(1240),
    more.pool,
    money.page.poolLater,
    money.shares.seen.now(money.shares.seen.anyone, money.shares.seen.named, "Pixel Fern"),
    money.split.member,
    money.fans.beta,
    desk.payday.lost.title,
    money.pay["in-flight"].title,
  ]).toEqual([
    "November's statement is late. Your money is safe, and we'll tell you when it's final.",
    "Your money is safe. We can't pay people under 18 yet.",
    "We can't pay you before you're 18. If you delete your account, we can't pay you later.",
    "Yes, that's mine",
    "Is this wallet yours?",
    "We owe you $353.04. We pay it first, then delete your account.",
    "Add a way to be paid first, or we can't pay you.",
    "If your bank says no after that, we can't pay you.",
    "Tax and payment fees",
    "A fan got their money back",
    "Taken back by a card company",
    "A card company gave it back",
    "A fix to October",
    "Makers' pool · from members who played 1,240 hours",
    "Each member's part goes to the games they played, by their own hours. Money from members who played nothing is shared by everyone's hours.",
    "The makers' pool is added from the 10th.",
    "Anyone can see your name and your share on Pixel Fern's money page, but never how much.",
    "A team member",
    "Fans who join now count from their first payment.",
    "We're asking Coinflow about this one.",
    "We're asking Coinflow about your last pay.",
  ]);
  expect(money.split.playLine).toEndWith(
    "Each member's part goes to the games they played, by how long they played each one.",
  );
});

it("says the same of an ask that is over to everyone in it, and names nobody", () => {
  // It also ends when someone in it closes their account. Then nobody took it back, and their share can change.
  expect(money.answer.gone).toBe("This ask is over. It changed nothing.");
});

it("promises a maker no payday that depends on somebody at Ruken, and says when one is late", () => {
  for (const { at, text } of makers)
    expect(text, at).not.toMatch(/(final|pay|paid|added|coming) on the 1[05]th|^coming on/i);
  expect([money.page.overdue, money.statement.overdue]).toEqual([
    "Payday is late. Your money is safe, and we'll tell you when it's sent.",
    money.page.overdue,
  ]);
});

it("sends money a bank refused on the next payday they can be paid on, never at once", () => {
  // It can be under $25 by then, or their tax form needs fixing too.
  for (const text of [
    money.pay["bank-no"].bankLine("$12.00"),
    money.pay["bank-no"].walletLine("$12.00"),
    money.inbox.noLine("$12.00"),
    desk.payday.failedLine,
  ])
    expect(text).toMatch(/on the next payday (you|they) can be paid on\.$/);
});

it("writes a studio's address with its @", () => {
  expect([money.fans.address("pixelfern"), money.split.address("pixelfern")]).toEqual([
    "ruken.io/join/@pixelfern",
    "ruken.io/@pixelfern/money",
  ]);
});

it("leaves out what the owner cut, what isn't approved, and any amount or time we'd have to keep", () => {
  for (const { at, text } of [...makers, ...staff]) {
    expect(text, at).not.toMatch(/Ruken AI|\bRemind\b|Bitcoin|Solana|\bSSN\b|Social Security|digital dollar/i);
    expect(text, at).not.toMatch(/\$\d/);
    expect(text, at).not.toMatch(/\b(he|she|him|his|her)\b/i);
    // The Privacy lines ship with the units that keep the facts, on the owner's date.
    expect(text, at).not.toMatch(/without your name|Who brought you|Who shares your studio's money/);
  }
  for (const { at, text } of makers) expect(text, at).not.toMatch(/\b(in|within) (\d|an? )/i);
});

it("names creators only in the pool, its statements and questions, the split, inbox, payday and creator holds", () => {
  expect([...makers, ...staff].filter(({ text }) => /\bcreators?\b/i.test(text)).map(({ at }) => at)).toEqual([
    "money.held.creator",
    "money.earned.home",
    "money.earned.homeName",
    "money.earned.line",
    "money.statement.lines.creators",
    "money.statement.lines.creators-back",
    "money.statement.more.creators",
    "money.statement.more.creators-back",
    ...["line", "change", "paid", "payout", "who", "limited", "title", "wants", "before", "stops"].map(
      key => "money.pool." + key,
    ),
    "money.shares.wrong.pool",
    "money.split.pool",
    "money.inbox.pool",
    "money.inbox.earned",
    "moneydesk.hold.creators",
    "moneydesk.hold.source",
    "moneydesk.hold.creatorTwo",
    "moneydesk.payday.roles",
    "moneydesk.who.heldCreator",
  ]);
  expect(money.pool.paid("$1.88", 1)).toBe("$1.88 to 1 creator");
  expect(money.pool.ended).not.toMatch(/said no|refused|rejected/i);
});
