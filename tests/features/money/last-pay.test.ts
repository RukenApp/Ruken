import { expect, it } from "bun:test";
import { lastPayLines, type LastPay } from "../../../src/features/money/last-pay.ts";
import { pickMoneyWords } from "../../../src/lib/words/money/index.ts";

const w = pickMoneyWords().leaving, GOES = "It goes away on January 5.";
const lines = (way: LastPay["way"], cents: number | null = 35304, sharers = false) =>
  lastPayLines({ cents, way, sharers }, "January 5", GOES, amount => `${amount} cents`, w);

it("says what is owed, that it is paid first, and what can still go wrong", () => {
  const until = "You can change your mind before January 5. After that, your saves, reviews and anything you bought are gone for good.";
  expect(lines("bank")).toEqual(["We owe you 35304 cents. We pay it first, then delete your account.", until, "If your bank says no after that, we can't pay you."]);
  expect(lines("usdc", null)).toEqual(["You earned money we haven't paid yet. We pay it first, then delete your account.", until, "If your wallet's address is wrong, we can't pay you."]);
  expect(lines("none")).toEqual(["We owe you 35304 cents. We pay it first, then delete your account.", "Add a way to be paid first, or we can't pay you.", GOES]);
});

it("promises no pay to someone who can't be paid", () => {
  expect(lines("cant")).toEqual([GOES, "We can't pay you right now. If you delete your account, you may not get this money."]);
  expect(lines("young")).toEqual([GOES, "We can't pay you before you're 18. If you delete your account, we can't pay you later."]);
  for (const way of ["cant", "young"] as const) expect(lines(way, null, true).join(" ")).not.toMatch(/pay it first|We owe/);
});

it("tells a maker whose studio's money is shared that the others stop earning too, right after the day", () => {
  for (const way of ["bank", "usdc", "none", "cant", "young"] as const) {
    const all = lines(way, 100, true), at = all.indexOf(w.sharers);
    expect(all[at - 1], way).toContain("January 5");
    expect(lines(way, 100)).not.toContain(w.sharers);
  }
});
