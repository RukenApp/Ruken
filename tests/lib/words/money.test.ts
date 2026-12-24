// The money words are complete before any money page is built (spec 2026-12-22 slice 10), so each unit finds its own here.
import { expect, it } from "bun:test";
import { words as en } from "../../../src/lib/words/en.ts";
import { pickMoneyWords } from "../../../src/lib/words/money/index.ts";
import { pickMoneyDeskWords } from "../../../src/lib/words/moneydesk/index.ts";

const money = pickMoneyWords(), desk = pickMoneyDeskWords();

type Leaf = { at: string; value: string | ((...inputs: unknown[]) => string) };
const leaves = (value: unknown, at: string): Leaf[] => typeof value !== "object" || value === null ? [{ at, value: value as Leaf["value"] }]
  : Object.entries(value).flatMap(([key, inner]) => leaves(inner, `${at}.${key}`));
/** Every word as it's read, with "value0", "value1" and so on where it takes something. */
const read = (value: unknown, at: string) => leaves(value, at).map((leaf) => {
  const inputs = typeof leaf.value === "string" ? [] : Array.from({ length: leaf.value.length }, (_, i) => "value" + i);
  return { at: leaf.at, inputs, text: typeof leaf.value === "string" ? leaf.value : leaf.value(...inputs) };
});
const makers = read(money, "money"), staff = read(desk, "moneydesk");

it("gives English for a language they lack, and stays out of the words every page loads", () => {
  expect(pickMoneyWords("zz")).toBe(money);
  expect(pickMoneyDeskWords("zz")).toBe(desk);
  for (const key of ["statement", "shares", "payday", "cashOut"]) expect(en).not.toHaveProperty(key);
});

it("leaves no word empty and drops no value it is given", () => {
  for (const { at, inputs, text } of [...makers, ...staff]) {
    expect(text.trim(), at).not.toBe("");
    for (const input of inputs) expect(text, at).toContain(input);
  }
});

it("counts one thing as one", () => {
  const { lines } = money.statement;
  expect([lines.sales(1), lines.sales(214), lines.pool(1), lines.fans(1), lines.fans(2)]).toEqual([
    "Extras sold · 1 sale", "Extras sold · 214 sales", "Makers' pool · from members who played 1 hour", "Bring a fan · 1 fan", "Bring a fan · 2 fans",
  ]);
  expect([money.fans.ended(1), money.fans.ended(2)]).toEqual(["Still counting · 1 fan's 12 months ended", "Still counting · 2 fans' 12 months ended"]);
  expect([desk.payday.yesAsk("$30.00", 1), desk.payday.yesAsk("$18,900", 1204)]).toEqual(["Pay $30.00 to 1 person?", "Pay $18,900 to 1,204 people?"]);
  expect([desk.close.line(1).split(".")[0], desk.close.line(38).split(".")[0]]).toEqual(["1 statement goes final", "38 statements go final"]);
  expect([desk.close.fine.fee(1, "$8.00"), desk.close.fine.fee(2, "$16.00")]).toEqual(["1 payment waits for a fee · $8.00", "2 payments wait for a fee · $16.00"]);
  expect([desk.who.waits(1, "$40.00"), desk.who.waits(5, "$210.00")]).toEqual(["This person is owed $40.00. It waits for them.", "These 5 are owed $210.00 in all. It waits for them."]);
});

it("has a card for the person and a reason for staff in every state a pay can be in", () => {
  const states = ["off", "suspended", "in-flight", "owes", "nothing", "under-18", "no-way", "bank-no", "confirm", "checking", "check-no", "tax", "next-time", "small", "ready"];
  expect(Object.keys(money.pay)).toEqual(states);
  expect(Object.keys(desk.who.why)).toEqual(states);
});

it("speaks of no bank, wallet, tax form or Coinflow while nobody can be paid", () => {
  const shown = read({ off: money.page.off, none: money.page.none, noneLine: money.page.noneLine, pay: money.pay.off, home: money.home.none, fans: money.fans, join: money.join, split: money.split, desk: desk.off }, "off");
  for (const { at, text } of shown) expect(text, at).not.toMatch(/Coinflow|USDC|\bbank|wallet|tax form/i);
  expect([money.page.off("$25"), money.split.today, desk.off]).toEqual([
    "Nobody pays yet: Ruken is free in the public beta. From launch, statements are final on the 10th, and we pay on the 15th, once you're owed $25. Only you and people with a share see this.",
    "Nobody pays yet: Ruken is free in the public beta. This is how it works from launch.",
    "Nobody pays on Ruken yet, so there's nothing to press here.",
  ]);
});

it("tells others in a split nothing but that a share waits", () => {
  expect(Object.keys(money.others)).toEqual(["noWay", "waits"]);
  expect([money.others.noWay("Leo"), money.others.waits("Leo")]).toEqual(["waits until Leo adds a bank or wallet", "Leo's share waits"]);
});

it("uses the words the spec proposed", () => {
  const { lines, more } = money.statement;
  expect([
    money.page.late("November"), `${money.pay["under-18"].title} ${money.pay["under-18"].line}`, money.leaving.young, money.add.yes, money.pay.confirm.title,
    money.leaving.owed("$353.04"), money.leaving.noWay, money.leaving.ifNo, lines.fees, lines["fan-back"], lines.dispute, lines["dispute-back"], lines.fix("October"), lines.pool(1240), more.pool,
    money.page.poolLater, money.answer.public, money.split.member, money.fans.beta, desk.payday.lost.title, money.pay["in-flight"].title,
  ]).toEqual([
    "November's statement is late. Your money is safe, and we'll tell you when it's final.", "Your money is safe. We can't pay people under 18 yet.",
    "We can't pay you before you're 18. If you delete your account, we can't pay you later.", "Yes, that's mine", "Is this wallet yours?",
    "We owe you $353.04. We pay it first, then delete your account.", "Add a way to be paid first, or we can't pay you.", "If your bank says no after that, we can't pay you.",
    "Tax and payment fees", "A fan got their money back", "Taken back by a card company", "A card company gave it back", "A fix to October", "Makers' pool · from members who played 1,240 hours",
    "Each member's part goes to the games they played, by their own hours. Money from members who played nothing is shared by everyone's hours.",
    "The makers' pool is added on the 10th.", "People can see your share on this studio's money page.", "A team member", "Fans who join now count from their first payment.",
    "We're asking Coinflow about this one.", "We're asking Coinflow about your last pay.",
  ]);
  expect(money.split.playLine).toEndWith("Each member's part goes to the games they played, by how long they played each one.");
});

it("sends money a bank refused on the next payday, never at once", () => {
  for (const text of [money.pay["bank-no"].bankLine("$12.00"), money.pay["bank-no"].walletLine("$12.00"), money.inbox.noLine("$12.00"), desk.payday.failedLine]) expect(text).toContain("on the next payday");
});

it("writes a studio's address with its @", () => {
  expect([money.fans.address("pixelfern"), money.split.address("pixelfern")]).toEqual(["ruken.io/join/@pixelfern", "ruken.io/@pixelfern/money"]);
});

it("leaves out what the owner cut, what isn't approved, and any amount or time we'd have to keep", () => {
  for (const { at, text } of [...makers, ...staff]) {
    expect(text, at).not.toMatch(/Ruken AI|\bcreators?\b|\bRemind\b|Bitcoin|Solana|\bSSN\b|Social Security|digital dollar/i);
    expect(text, at).not.toMatch(/\$\d/);
    expect(text, at).not.toMatch(/\b(he|she|him|his|her)\b/i);
    // The Privacy lines ship with the units that keep the facts, on the owner's date.
    expect(text, at).not.toMatch(/without your name|Who brought you|Who shares your studio's money/);
  }
  for (const { at, text } of makers) expect(text, at).not.toMatch(/\b(in|within) (\d|an? )/i);
});
