import { expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { MoneyNews } from "../../../src/features/money/news.ts";
import { moneyNotice, shownUnder } from "../../../src/features/studio/money/notices.ts";
import { moneyFormat } from "../../../src/features/studio/money/written.ts";
import { pickMoneyPageWords } from "../../../src/lib/words/moneypages/index.ts";

// What the Studio inbox says about money: each row's words, where it leads, and which ones wait for the reader.

const w = pickMoneyPageWords(),
  f = moneyFormat("en"),
  at = new Date("2026-11-10T18:00:00Z"),
  NOVEMBER = toMonth("2026-11"),
  row = { id: "one", at, fresh: false };
const written = (one: MoneyNews) => {
  const { title, line, needs, href } = moneyNotice(one, w, f);
  return [title, line, needs, href];
};

it("says each thing in its own words, and leads to where it is", () => {
  expect(
    moneyNotice({ ...row, kind: "final", statement: "st", month: NOVEMBER, studio: "Fern", cents: 41_250 }, w, f),
  ).toEqual({
    id: "final:one",
    kind: "money",
    at: at.toISOString(),
    fresh: false,
    title: "Your November statement is final",
    line: "Fern · $412.50",
    needs: null,
    href: "/studio/money/statements/st",
    icon: "coin",
    face: null,
    photo: null,
  });
  expect([
    written({ ...row, kind: "paid", cents: 8225, way: { kind: "bank", last4: "6789" } }),
    written({ ...row, kind: "paid", cents: 8225, way: { kind: "usdc", last4: "a1b2" } }),
    written({ ...row, kind: "paid", cents: 8225, way: null }),
    written({ ...row, kind: "no", cents: 1375, way: "bank" }),
    written({ ...row, kind: "no", cents: 1375, way: "usdc" }),
    written({ ...row, kind: "confirm" }),
    written({ ...row, kind: "tax" }),
    written({ ...row, kind: "held", cents: 271 }),
    written({ ...row, kind: "held-paid", cents: 271 }),
    written({ ...row, kind: "held-fake", cents: 271 }),
  ]).toEqual([
    [
      "We sent you $82.25",
      "To your bank, ending 6789. It can take your bank a while to show it.",
      null,
      "/studio/money",
    ],
    ["We sent you $82.25", "To your USDC wallet, ending a1b2", null, "/studio/money"],
    ["We sent you $82.25", null, null, "/studio/money"],
    ["Your bank said no", w.inbox.noLine("$13.75"), "Fix it", "/studio/money/pay"],
    ["Your pay didn't get to your wallet", w.inbox.noLine("$13.75"), "Fix it", "/studio/money/pay"],
    [w.inbox.confirm, "We send nothing there until you say yes.", "Look at it", "/studio/money/pay"],
    ["Your tax form needs fixing", "We can't pay you until it's right.", "Fix it", "/studio/money/tax"],
    [w.inbox.held("$2.71"), null, null, "/studio/money"],
    [w.inbox.heldPaid("$2.71"), null, null, "/studio/money"],
    [w.inbox.heldFake("$2.71"), null, null, "/studio/money"],
  ]);
});

it("says how much is held, and leaves the reason to Money", () => {
  const says = moneyNotice({ ...row, kind: "held", cents: 271 }, w, f);
  expect([says.title, says.line, says.href]).toEqual(["$2.71 waits while we look", null, "/studio/money"]);
});

it("says a bank that said no still needs fixing when nothing is owed, and gives no day to a tax form", () => {
  for (const cents of [0, -500])
    expect(written({ ...row, kind: "no", cents, way: "bank" })).toEqual([
      "Your bank said no",
      "Fix it, so your next pay can get to you.",
      "Fix it",
      "/studio/money/pay",
    ]);
  expect(moneyNotice({ ...row, at: null, kind: "tax" }, w, f).at).toBeNull();
});

it("names the bank or wallet of now, and none that another took the place of", () => {
  const changed = (now: Extract<MoneyNews, { kind: "changed" }>["now"]) => written({ ...row, kind: "changed", now });
  expect([changed({ kind: "bank", last4: "6789" }), changed({ kind: "usdc", last4: "a1b2" }), changed(null)]).toEqual([
    ["Where we pay you changed", w.inbox.changedBank("6789"), null, "/studio/money/pay"],
    ["Where we pay you changed", w.inbox.changedWallet("a1b2"), null, "/studio/money/pay"],
    ["Where we pay you changed", null, null, "/studio/money/pay"],
  ]);
});

it("says who asks about shares, and what a question was about", () => {
  expect(moneyNotice({ ...row, kind: "shares", ask: "ask", name: "Mia" }, w, f)).toMatchObject({
    title: "Mia wants to change shares",
    line: "Everyone has to say yes",
    needs: "Look at it",
    href: "/studio/money/shares/ask",
    face: "Mia",
  });
  expect(moneyNotice({ ...row, kind: "shares", ask: "ask", name: null }, w, f)).toMatchObject({
    title: "Someone who left wants to change shares",
    face: "Someone who left",
  });
  expect(written({ ...row, kind: "agreed", ask: "ask", studio: "Fern", from: toMonth("2026-12") })).toEqual([
    "Everyone said yes to the new shares",
    "Fern · from December 1",
    null,
    "/studio/money/shares/ask",
  ]);
  const answer = (about: Extract<MoneyNews, { kind: "answer" }>["about"]) =>
    written({ ...row, kind: "answer", statement: "st", month: NOVEMBER, about });
  expect(
    [
      answer({ line: { key: "fans", cents: 880, fans: 4 } }),
      answer({ line: { key: "fees:pond", cents: -100, gameId: "pond", game: "Pond" } }),
      answer({ name: "Mia", percent: 40 }),
      answer({ name: null, percent: 40 }),
      answer("held"),
    ].map(([title, line, , href]) => [title, line, href]),
  ).toEqual(
    ["Bring a fan · 4 fans", "Tax and payment fees · Pond", "Mia · 40%", "Someone who left · 40%", "Held money"].map(
      about => ["Ruken answered your money question", "November statement · " + about, "/studio/money/statements/st"],
    ),
  );
});

it("puts what waits under Needs you and the rest under News", () => {
  const notices = [
    { ...row, kind: "tax" as const },
    { ...row, kind: "held" as const, cents: 1, fresh: true },
    { ...row, kind: "held-fake" as const, cents: 1 },
  ].map(one => moneyNotice(one, w, f));
  const kinds = (show: "everything" | "needs" | "news") => shownUnder(show, notices).map(({ id }) => id);
  expect([kinds("everything"), kinds("needs"), kinds("news")]).toEqual([
    ["tax:one", "held:one", "held-fake:one"],
    ["tax:one"],
    ["held:one", "held-fake:one"],
  ]);
});
