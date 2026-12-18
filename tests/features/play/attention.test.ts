import { describe, expect, it } from "bun:test";
import { createAttention, createBeatReporter } from "../../../src/features/play/attention.ts";

const yes = { tabShowing: true, frameOnScreen: true, frameFocused: true };

describe("createAttention", () => {
  it("says no before it has looked at all", () => {
    expect(createAttention().report()).toBe(false);
  });
  it("says yes when every look was attentive", () => {
    const a = createAttention();
    a.look(yes);
    a.look(yes);
    expect(a.report()).toBe(true);
  });
  it.each(["tabShowing", "frameOnScreen", "frameFocused"] as const)(
    "one look without %s breaks the stretch",
    (key) => {
      const a = createAttention();
      a.look(yes);
      a.look({ ...yes, [key]: false });
      a.look(yes);
      expect(a.report()).toBe(false);
    },
  );
  it("keeps a broken stretch until the server has taken a beat", () => {
    const a = createAttention();
    a.look({ ...yes, frameFocused: false });
    a.report();
    a.look(yes);
    expect(a.report()).toBe(false);
    a.taken();
    a.look(yes);
    expect(a.report()).toBe(true);
  });
});

it("reports every 30 seconds, carrying a paused or hidden stretch across a lost beat", async () => {
  const reports: boolean[] = [];
  const sample = createBeatReporter(0, async (attentive) => {
    reports.push(attentive);
    return reports.length !== 2;
  });
  await sample(29_999, yes);
  expect(reports).toEqual([]);
  await sample(30_000, yes);
  await sample(45_000, { ...yes, paused: true });
  await sample(60_000, yes);
  await sample(90_000, yes);
  await sample(120_000, { ...yes, tabShowing: false });
  await sample(150_000, yes);
  expect(reports).toEqual([true, false, false, false, true]);
});
