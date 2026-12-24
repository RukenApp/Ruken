import { describe, expect, it } from "bun:test";
import { notFound, stillWritten, type Call } from "../../../src/features/money/looks.ts";

// A payout the provider doesn't find, by what it was asked and answered before. `15.5` is half past three in the afternoon of the first day.

const BEGAN = new Date("2027-04-15T00:00:00Z"), at = (hours: number) => new Date(BEGAN.getTime() + hours * 3_600_000);
const calls = (...rows: [hours: number, what: Call["what"], answer: string][]): Call[] => rows.map(([hours, what, answer]) => ({ what, answer, at: at(hours) }));
const FIRST = [0, "send", "asking"] as const, first = (...more: [number, Call["what"], string][]) => calls([...FIRST], ...more);

describe("a payout the provider doesn't find", () => {
  it.each<[name: string, asked: Call[], hours: number, mayTry: boolean, lost: string | null]>([
    ["waits half an hour before a second try", first(), 0.49, false, null],
    ["may go again after that", first([0, "send", "unsure"]), 0.5, true, null],
    ["waits as long after each try", first([1, "send", "asking"]), 1.4, false, null],
    ["may go again until a day after the first try", first([1, "send", "asking"]), 23.9, true, null],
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
});

describe("a written answer", () => {
  const written = (...more: [number, Call["what"], string][]) => first([1, "find", "paid"], [2, "find", "sent"], [2, "written", "never-sent sent"], ...more);
  it.each<[name: string, calls: Call[], says: string, stands: boolean]>([
    ["isn't there", first([2, "find", "sent"]), "sent", false],
    ["counts while the search says the same", written([3, "find", "sent"]), "sent", true],
    ["ends when the search says something else", written([3, "find", "sent"]), "paid", false],
    ["doesn't begin again when the search goes back to that", written([3, "find", "stuck"]), "sent", false],
    ["isn't ended by a look with no answer, or another number", written([3, "find", "down"], [4, "find", "number:co"]), "sent", true],
    ["is the last one", written([3, "find", "stuck"], [3, "written", "came-back stuck co"]), "stuck", true],
  ])("%s", (_, calls, says, stands) => {
    expect(stillWritten(calls, says)).toBe(stands);
  });
});
