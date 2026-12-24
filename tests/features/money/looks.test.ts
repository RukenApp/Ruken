import { describe, expect, it } from "bun:test";
import { mayGoAgain, notFound, type Call } from "../../../src/features/money/looks.ts";

// A payout the provider doesn't find, by what it was asked and answered before. `15.5` is half past three in the afternoon of the first day.

const BEGAN = new Date("2027-04-15T00:00:00Z"), at = (hours: number) => new Date(BEGAN.getTime() + hours * 3_600_000);
const calls = (...rows: [hours: number, what: Call["what"], answer: string][]): Call[] => rows.map(([hours, what, answer]) => ({ what, answer, at: at(hours) }));
const FIRST = [0, "send", "asking"] as const, first = (...more: [number, Call["what"], string][]) => calls([...FIRST], ...more);

describe("a payout the provider doesn't find", () => {
  it.each<[name: string, asked: Call[], hours: number, mayTry: boolean, lost: string | null]>([
    ["waits half an hour before a second try", first(), 0.49, false, null],
    ["may go again after that", first([0, "send", "unsure"]), 0.5, true, null],
    ["waits as long after each try", first([1, "send", "asking"]), 1.4, false, null],
    ["may go again until 23 hours after the first try", first([1, "send", "asking"]), 22.9, true, null],
    ["may not after that, however short ago the last one was", first([22, "send", "asking"]), 23, false, null],
    ["isn't lost until a day after the last one", first([23, "send", "asking"], [23, "send", "unsure"]), 46.9, false, null],
    ["is lost then", first([23, "send", "asking"], [23, "send", "unsure"]), 47, false, "not-sent"],
    ["is lost after a day in which there was no answer to a look, once there is one", first([1, "find", "down"], [23, "find", "down"]), 24, false, "not-sent"],
    ["isn't tried again after a second try was told no", first([1, "send", "asking"], [1, "send", "short"]), 3, false, null],
    ["keeps that as the reason", first([1, "send", "asking"], [1, "send", "short"]), 25, false, "short"],
    ["keeps whose fault it was", first([1, "send", "asking"], [1, "send", "refused:bank"]), 25, false, "bank"],
    ["is never lost once its key was seen", first([1, "send", "asking"], [1, "send", "seen"]), 500, false, null],
    ["is never lost once a send had a number, also another payout's", first([0, "send", "sent:co"]), 500, false, null],
    ["is never lost once a look found something", first([1, "find", "another:co"]), 500, false, null],
    ["is left alone when nobody wrote down a try", [], 500, false, null],
  ])("%s", (_, asked, hours, mayTry, lost) => {
    expect(notFound(asked, at(hours))).toEqual({ mayTry, lost });
  });

  it("may still go again while it only waits for the half hour, and never once anything ended that", () => {
    expect(mayGoAgain(first(), at(0.1))).toBe(true);
    for (const [hours, ...more] of [[23], [1, [1, "send", "seen"]], [1, [1, "send", "short"]], [1, [1, "find", "another:co"]]] as [number, ...[number, Call["what"], string][]][])
      expect(mayGoAgain(first(...more), at(hours))).toBe(false);
    expect(mayGoAgain([], at(1))).toBe(false);
  });
});
