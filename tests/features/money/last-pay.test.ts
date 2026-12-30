import { expect, it } from "bun:test";
import { lastPayLines, MOST_DAYS, type LastPay } from "../../../src/features/money/last-pay.ts";
import { pickMoneyPageWords } from "../../../src/lib/words/moneypages/index.ts";

const w = pickMoneyPageWords().leaving,
  GOES = "It goes away on January 5.";
const lines = (
  way: LastPay["way"],
  {
    cents = 35304,
    sharers = false,
    late = false,
    asked = false,
  }: { cents?: number | null; sharers?: boolean; late?: boolean; asked?: boolean } = {},
) => lastPayLines({ cents, way, sharers, late }, "January 5", GOES, amount => `${amount} cents`, w, asked);
const OWED = "We owe you 35304 cents. We pay it first, then delete your account.",
  MONEY = "There's money here that we haven't paid you.";
const UNTIL =
    "You can change your mind before January 5. After that, your saves, reviews and anything you bought are gone for good.",
  WAIT = "Paying you can take up to 80 more days. After that your account goes, even if we couldn't pay you.";

it("says what is owed, that it is paid first, how long that can take, and what can still go wrong", () => {
  expect(lines("bank")).toEqual([OWED, UNTIL, "If your bank says no after that, we can't pay you.", WAIT]);
  expect(lines("usdc", { cents: null })).toEqual([
    "You earned money we haven't paid yet. We pay it first, then delete your account.",
    UNTIL,
    "If your wallet's address is wrong, we can't pay you.",
    WAIT,
  ]);
  expect(MOST_DAYS).toBe(80);
});

it.each([
  ["none", "Add a way to be paid first, or we can't pay you."],
  ["tax", "Do your tax form first, or we can't pay you."],
  ["confirm", "Say your wallet is yours first, or we can't pay you."],
  ["check", "Coinflow has to check who you are first, or we can't pay you."],
] as const)(
  "says what to do first when the way is %s, and that only a kept account can do it once they have asked",
  (way, todo) => {
    expect(lines(way)).toEqual([OWED, todo, GOES]);
    expect(lines(way, { asked: true })).toEqual([OWED, todo + " To do that, keep your account.", GOES]);
  },
);

it("pays someone whose check still runs only if it passes", () => {
  expect(lines("checking")).toEqual([
    MONEY,
    "Coinflow is checking who you are. If the check passes, we pay you first, then delete your account.",
    UNTIL,
    WAIT,
  ]);
});

it("promises no pay to someone who can't be paid", () => {
  expect(lines("cant")).toEqual([
    MONEY,
    GOES,
    "We can't pay you right now. If you delete your account, you may not get this money.",
  ]);
  expect(lines("young")).toEqual([
    GOES,
    "We can't pay you before you're 18. If you delete your account, we can't pay you later.",
  ]);
  for (const way of ["cant", "young"] as const)
    for (const asked of [false, true])
      expect(lines(way, { cents: null, sharers: true, asked }).join(" ")).not.toMatch(
        /pay it first|pay you first|We owe/,
      );
});

it("says how long the account may stay when no pay is promised, on the card and once they have asked", () => {
  const LATE = "Deleting your account can take up to 80 more days.";
  for (const asked of [false, true]) {
    expect(lines("nothing", { cents: null, sharers: true, late: true, asked })).toEqual([GOES, w.sharers, LATE]);
    expect(lines("nothing", { cents: null, late: true, asked })).toEqual([GOES, LATE]);
    for (const way of ["none", "tax", "confirm", "check", "cant", "young"] as const) {
      expect(lines(way, { late: true, asked }), way).toContain(LATE);
      expect(lines(way, { asked }), way).not.toContain(LATE);
    }
    // These say how long paying them can take.
    for (const way of ["bank", "usdc", "checking"] as const)
      expect(lines(way, { late: true, asked }), way).toEqual(lines(way, { asked }));
  }
});

it("tells a maker whose studio's money is shared that the others stop earning too, right after the day", () => {
  for (const way of [
    "bank",
    "usdc",
    "none",
    "tax",
    "confirm",
    "check",
    "checking",
    "cant",
    "young",
    "nothing",
  ] as const) {
    const all = lines(way, { cents: 100, sharers: true }),
      at = all.indexOf(w.sharers);
    expect(all[at - 1], way).toContain("January 5");
    expect(lines(way, { cents: 100 })).not.toContain(w.sharers);
  }
});
