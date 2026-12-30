import { expect, it } from "bun:test";
import {
  awardTally,
  isFresh,
  nextStep,
  rowOf,
  STEPS,
  workOn,
  type MyAward,
} from "../../../src/features/studio/awards.ts";
import { words as w } from "../../../src/lib/words/selling/en.ts";
import { ids } from "../../../src/params/awardstep.ts";

const coin: MyAward = {
  id: "coin",
  code: "coin-keeper",
  codeFixed: true,
  name: "Coin Keeper",
  how: "Grab 100 coins",
  secret: false,
  state: "live",
  words: "Live",
  percent: 64,
  change: null,
  why: null,
};
const change = {
  name: coin.name,
  how: "Grab 200 coins",
  secret: false,
  state: "waiting" as const,
  words: "Waiting for a check",
};

it("has an address for each question", () => {
  expect([...ids]).toEqual([...STEPS]);
});

it("asks one that was never sent, from the first question without an answer", () => {
  const draft = { ...coin, state: "draft" as const, codeFixed: false };
  expect(
    [
      draft,
      { ...draft, codeFixed: true },
      { ...draft, ask: { by: "Leo", back: null } },
      coin,
      { ...coin, state: "sent_back" as const },
    ].map(isFresh),
  ).toEqual([true, false, false, false, false]);
  expect([nextStep({ ...draft, how: null }), nextStep(draft)]).toEqual(["how", "secret"]);
});

it("works on the change beside one that was accepted, or on a new one, and on nothing else", () => {
  expect(workOn(coin)).toBeNull();
  expect(workOn({ ...coin, state: "retired" })).toBeNull();
  expect(workOn({ ...coin, change })).toBe(change);
  const fresh = { ...coin, state: "sent_back" as const };
  expect(workOn(fresh)).toBe(fresh);
});

it("says a row in the maker's words", () => {
  const draft = { ...coin, state: "draft" as const, codeFixed: false };
  expect(
    [
      coin,
      { ...coin, secret: true },
      { ...coin, state: "retired" as const },
      { ...draft, how: null },
      draft,
      { ...draft, codeFixed: true },
    ].map(one => rowOf(one, w)),
  ).toEqual([
    { title: "Coin Keeper", line: "Grab 100 coins" },
    { title: "Secret: Coin Keeper", line: "Hidden until a player earns it" },
    { title: "Coin Keeper", line: "Players who have it keep it" },
    { title: "Coin Keeper", line: "go on from question 2" },
    { title: "Coin Keeper", line: "go on from question 3" },
    { title: "Coin Keeper", line: "Grab 100 coins" },
  ]);
});

it("counts what players can earn and what waits, for the tile on the game's home", () => {
  expect(
    awardTally([
      coin,
      { ...coin, change },
      { ...coin, state: "retired" },
      { ...coin, state: "waiting" },
      { ...coin, state: "draft" },
    ]),
  ).toEqual({ live: 2, waiting: 2 });
});
