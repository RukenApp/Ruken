import { expect, it } from "bun:test";
import { extra, hours, membership, played } from "../../../src/features/pages/makerpages/money.ts";
import { words } from "../../../src/lib/words/makerpages/en.ts";

const { paid: w } = words;
const sum = (cents: readonly number[]) => cents.reduce((all, one) => all + one, 0);
/** The first amount of money a sentence names, in cents. */
const named = (sentence: string) => Number(/\$(\d+)/.exec(sentence)![1]) * 100;

it("adds each example up to the amount its heading names", () => {
  expect(sum(extra)).toBe(named(w.extra.example));
  expect(sum(membership)).toBe(named(w.membership.example));
  expect(sum(played)).toBe(named(w.member.example));
  expect(w.member.example).toContain(`for ${sum(hours)} hours`);
  for (const [labels, cents] of [
    [w.extra.parts, extra],
    [w.membership.parts, membership],
    [w.member.games, played],
  ] as const)
    expect(labels).toHaveLength(cents.length);
});

it("gives makers 70% of an extra and half of a membership, shared by hours", () => {
  expect(extra).toEqual([700, 300]);
  expect(membership).toEqual([500, 500]);
  expect(played).toEqual([300, 150, 50]);
  expect(w.member.played("Game C", 1)).toBe("Game C, played 1 hour");
});

// Section 7 of the public pages spec: no payment company's fee is agreed, so only round amounts and the owner's $25 may show.
it("names no amount that rests on a payment fee, and says what hasn't started", () => {
  const said = JSON.stringify(words);
  expect([...new Set(said.match(/\$[\d.]*\d/g))].sort()).toEqual(["$10", "$25", "$5"]);
  expect(said).not.toMatch(/\bcents\b|hidden tab|plays nothing/i);
  expect(w.extra.today).toBe("Extras aren't open yet.");
  expect(w.membership.today).toBe("Memberships start at launch.");
  // The top is the first screen, so it must be true today by itself.
  expect(w.intro).toStartWith(
    "Nobody pays yet: Ruken is free until launch. From launch, you keep 70% of every extra you sell,",
  );
  expect(w.member.own).toBe("Ruken's own games take nothing from the makers' pool.");
  expect(w.when.line).toStartWith("From launch");
});
