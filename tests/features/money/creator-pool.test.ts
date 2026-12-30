import { expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import {
  CLIP_PERCENTS,
  dealIn,
  isPoolDeal,
  isPoolReply,
  POOL_PERCENTS,
  sameDeal,
  type AgreedDeal,
} from "../../../src/features/money/creator-pool.ts";

// What a studio may give creators, and which deal counts in a month (Slice 10a spec, 7.1).

it("takes the percents that are drawn, and nothing else", () => {
  expect([POOL_PERCENTS, CLIP_PERCENTS]).toEqual([
    [0, 5, 10, 15, 20],
    [70, 50, 30],
  ]);
  for (const percent of POOL_PERCENTS)
    for (const clips of CLIP_PERCENTS) expect(isPoolDeal({ percent, clips })).toBe(true);
  for (const wrong of [
    { percent: 12, clips: 70 },
    { percent: 10, clips: 60 },
    { percent: "10", clips: 70 },
    { percent: 10, clips: null },
    { percent: 100, clips: 30 },
  ])
    expect(isPoolDeal(wrong), JSON.stringify(wrong)).toBe(false);
  expect(["yes", "no", "take_back", "again", "", null, 1].filter(isPoolReply)).toEqual(["yes", "no", "take_back"]);
});

it("counts the newest deal whose month has come, and of two from one month the last one agreed to", () => {
  const deal = (id: string, from: string, at: string, percent: number): AgreedDeal => ({
    id,
    from: toMonth(from),
    at: new Date(at),
    percent,
    clips: 70,
  });
  const all = [
    deal("a", "2027-04", "2027-03-02T12:00Z", 10),
    deal("c", "2027-04", "2027-03-20T12:00Z", 5),
    deal("b", "2027-06", "2027-05-20T12:00Z", 0),
  ];
  for (const versions of [all, all.toReversed()])
    expect(
      ["2027-03", "2027-04", "2027-05", "2027-06", "2028-01"].map(month => dealIn(toMonth(month), versions)?.percent),
    ).toEqual([undefined, 5, 5, 0, 0]);
  expect(dealIn(toMonth("2027-04"), all)).toEqual({ percent: 5, clips: 70 });
});

it("knows when nothing would change: off is off, however it would be split", () => {
  const now = { percent: 10, clips: 70 };
  expect([
    sameDeal(now, now),
    sameDeal(now, { percent: 10, clips: 50 }),
    sameDeal(now, { percent: 0, clips: 70 }),
  ]).toEqual([true, false, false]);
  expect([
    sameDeal(null, { percent: 0, clips: 30 }),
    sameDeal({ percent: 0, clips: 70 }, { percent: 0, clips: 30 }),
    sameDeal(null, now),
  ]).toEqual([true, true, false]);
});
