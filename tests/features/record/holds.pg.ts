import { afterEach, beforeEach, expect, it } from "bun:test";
import {
  aiBudget,
  aiStops,
  lockAiLimit,
  restLooks,
  setAiLimit,
  setAside,
  settle,
  startAgain,
  stoppedNow,
  type AiHold,
  type AiLane,
  type AiStop,
  type NewAiCall,
  type Stopped,
} from "../../../src/features/record/record.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { spendOn } from "../../support/ai-spend.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Money is set aside before a call and counted after it (AI moderation spec, sections 7 and 13).
let database: TestDatabase, db: TestDatabase["prisma"];
const inside = (work: () => Promise<void>) => async () => {
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
const now = new Date("2026-12-22T12:00:00Z"),
  yesterday = new Date("2026-12-21T12:00:00Z");
const minutes = (count: number, from = now) => new Date(from.getTime() + count * 60_000);
const call = (costMicros: number, at: Date) =>
  ({
    at,
    port: "decisions",
    adapter: "vendor",
    purpose: "post",
    costMicros,
    verdict: "fine",
    sure: 97,
    subjectKind: "review",
    subjectId: "one",
  }) satisfies NewAiCall;
const setLimit = (limitMicros: number) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "owner", now }));
const spend = (costMicros: number, at = yesterday) => db.$transaction(tx => spendOn(tx, call(costMicros, at)));
const ask = (micros: number, { lane = "pictures", at = now }: { lane?: AiLane; at?: Date } = {}) =>
  setAside({ lane, micros, at });
const end = (hold: AiHold, costMicros: number, at = now) =>
  db.$transaction(tx => settle(tx, hold, call(costMicros, at)));
const held = (answers: (AiHold | AiStop)[]) => answers.filter(answer => typeof answer !== "string");
async function hold(...asked: Parameters<typeof ask>): Promise<AiHold> {
  const answer = await ask(...asked);
  if (typeof answer === "string") throw new Error("stopped by the " + answer);
  return answer;
}
/** All that is spent and set aside, as it is at one moment. */
const used = async () =>
  Number(
    (
      await db.$queryRaw<{ all: bigint }[]>`SELECT (coalesce((SELECT sum("spentMicros") FROM "AiBudget"), 0)
  + coalesce((SELECT sum("micros") FROM "AiHold"), 0))::bigint AS "all"`
    )[0]!.all,
  );
const spent = async (at = now) => (await aiBudget(at)).spentMicros;
const again = (what: Stopped) => db.$transaction(tx => startAgain(tx, what));

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterEach(async () => {
  await database?.stop();
});

it(
  "makes ten of fifty calls at once when there is room for ten, and is never over the limit",
  inside(async () => {
    await setLimit(1_000);
    await spend(950);
    const answers = await Promise.all(Array.from({ length: 50 }, () => ask(5)));
    expect(held(answers)).toHaveLength(10);
    expect(answers.filter(answer => answer === "month")).toHaveLength(40);
    expect(await used()).toBe(1_000);
    // Each costs less than was set aside, so others start while these end.
    const seen = await Promise.all([
      ...held(answers).map(async one => {
        await end(one, 3);
        return used();
      }),
      ...Array.from({ length: 20 }, async () => {
        await ask(5);
        return used();
      }),
    ]);
    expect(Math.max(...seen)).toBeLessThanOrEqual(1_000);
    expect([await spent(), await db.aiCall.count()]).toEqual([980, 11]);
  }),
);

it(
  "counts what a call cost in place of what was set aside for it, or leaves both when that goes wrong",
  inside(async () => {
    await setLimit(1_000);
    const one = await hold(60);
    expect(await db.aiHold.findMany({ omit: { id: true } })).toEqual([
      { month: new Date("2026-12-01"), micros: 60n, lane: "pictures", at: now },
    ]);
    await expect(
      db.$transaction(async tx => {
        await settle(tx, one, call(8, now));
        throw new Error("the press failed");
      }),
    ).rejects.toThrow("the press failed");
    expect([await used(), await spent(), await db.aiCall.count()]).toEqual([60, 0, 0]);
    const id = await end(one, 8);
    expect(await db.aiCall.findMany({ select: { id: true, costMicros: true } })).toEqual([{ id, costMicros: 8n }]);
    expect([await used(), await spent()]).toEqual([8, 8]);
  }),
);

it(
  "counts all that was set aside for a call that broke off",
  inside(async () => {
    await setLimit(1_000);
    const lost = await hold(60);
    // It is in the way at once, and spent for good after a quarter of an hour.
    expect(await ask(50)).toBe("day");
    await hold(1, { at: minutes(14) });
    expect(await spent()).toBe(0);
    await hold(1, { at: minutes(16) });
    expect(await spent()).toBe(60);
    expect(await db.aiCall.findMany()).toMatchObject([
      { at: now, adapter: "lost", purpose: "pictures", verdict: null, subjectId: null, costMicros: 60n },
    ]);
    // An answer that comes after all is kept, and costs nothing more.
    await end(lost, 9, minutes(17));
    expect([await spent(), await used()]).toEqual([60, 62]);
    expect((await db.aiCall.findFirstOrThrow({ where: { adapter: "vendor" } })).costMicros).toBe(0n);
  }),
);

it(
  "counts all of a call that cost more than was set aside, and stops its kind until someone starts it again",
  inside(async () => {
    await setLimit(1_000);
    const [first, second, words] = [await hold(20), await hold(20), await hold(5, { lane: "words" })];
    const id = await end(first, 33);
    expect([await spent(), await used(), await stoppedNow()]).toEqual([33, 58, ["pictures"]]);
    expect(await db.staffRecord.findMany({ omit: { id: true } })).toMatchObject([
      { actor: "ai", action: "ai.over", room: "ai", aiCallId: id, detail: { lane: "pictures" }, at: now },
    ]);
    // A free call waits too. The others go on, and those that were out already end as they would have.
    expect([await ask(1), await ask(0)]).toEqual(["over", "over"]);
    await hold(1, { lane: "words" });
    await hold(1, { lane: "staff" });
    await end(second, 20);
    await end(words, 5);
    expect([await spent(), await stoppedNow()]).toEqual([58, ["pictures"]]);
    // It outlasts the month, and a new limit.
    expect(await ask(1, { at: new Date("2027-01-05T12:00:00Z") })).toBe("over");
    await setLimit(1_001);
    expect([await stoppedNow(), await ask(1)]).toEqual([["pictures"], "over"]);
    expect([await again("staff"), await again("pictures"), await again("pictures")]).toEqual([false, true, false]);
    expect(await stoppedNow()).toEqual([]);
    await hold(1);
  }),
);

it(
  "starts the looks again only for the reason they rest for",
  inside(async () => {
    await db.$transaction(tx => restLooks(tx, "key", now));
    expect(await stoppedNow()).toEqual(["rest_key"]);
    expect([await again("rest_money"), await stoppedNow()]).toEqual([false, ["rest_key"]]);
    expect([await again("rest_key"), await stoppedNow()]).toEqual([true, []]);
  }),
);

it(
  "says beforehand what would stop each kind of call, with what is set aside and the day's share",
  inside(async () => {
    const stops = async (micros = 0) => {
      const { stopOf } = await aiStops(now);
      return (["words", "pictures", "staff"] as const).map(lane => stopOf(lane, micros));
    };
    expect(await stops()).toEqual(["month", "month", "month"]);
    await setLimit(1_000);
    expect([await stops(100), await stops(101)]).toEqual([
      [null, null, null],
      ["day", "day", "day"],
    ]);
    const out = await hold(100);
    expect([await stops(), await aiStops(now)]).toMatchObject([
      ["day", "day", "day"],
      { limit: 1_000, spent: 0, held: 100 },
    ]);
    await end(out, 40);
    expect([await stops(60), await aiStops(now)]).toMatchObject([[null, null, null], { spent: 40, held: 0 }]);
    await spend(760);
    expect(await stops()).toEqual(["words", null, null]);
    await end(await hold(5, { lane: "staff" }), 6);
    // The money alone would let it go on.
    expect([await stops(), (await aiStops(now)).short("staff")]).toEqual([["words", null, "over"], null]);
    await spend(200);
    expect(await stops()).toEqual(["month", "month", "over"]);
  }),
);

it(
  "adds only what is over when a call that was counted as lost cost more, and stops its kind",
  inside(async () => {
    await setLimit(1_000);
    const lost = await hold(20);
    await hold(1, { lane: "staff", at: minutes(16) });
    expect([await spent(), await stoppedNow()]).toEqual([20, []]);
    await end(lost, 33, minutes(17));
    expect([await spent(), await used(), await stoppedNow()]).toEqual([33, 34, ["pictures"]]);
    expect(
      (await db.aiCall.findMany({ orderBy: { at: "asc" } })).map(({ adapter, costMicros }) => [adapter, costMicros]),
    ).toEqual([
      ["lost", 20n],
      ["vendor", 13n],
    ]);
  }),
);

it(
  "counts what a late call cost over in the month its money was set aside in",
  inside(async () => {
    await setLimit(1_000);
    const before = new Date("2027-01-01T05:59:00Z"),
      after = new Date("2027-01-01T06:20:00Z"),
      lost = await hold(20, { at: before });
    await hold(1, { lane: "staff", at: after });
    await end(lost, 33, after);
    expect([await spent(before), await spent(after)]).toEqual([33, 0]);
  }),
);

it(
  "counts a call in the month it began in, however late it ends",
  inside(async () => {
    await setLimit(1_000);
    // Midnight in Chicago is 06:00 UTC in winter.
    const before = new Date("2027-01-01T05:59:00Z"),
      after = new Date("2027-01-01T06:01:00Z");
    const one = await hold(40, { at: before });
    await hold(20, { at: before });
    // What December set aside takes nothing from January, which starts with the same limit.
    const first = await hold(100, { at: after });
    await end(one, 30, after);
    expect([await spent(before), await spent(after)]).toEqual([30, 0]);
    await end(first, 100, after);
    expect(await ask(1, { at: minutes(20, after) })).toBe("day");
    // That ask counted the one that broke off.
    expect([await spent(before), await spent(after)]).toEqual([50, 100]);
  }),
);

it(
  "obeys a limit lowered while a call is out, and waits for one that is being changed",
  inside(async () => {
    await setLimit(1_000);
    await spend(500);
    const out = await hold(50);
    await setLimit(520);
    expect(await ask(1)).toBe("month");
    await end(out, 10);
    await end(await hold(5), 5);
    const [asking] = await db.$transaction(async tx => {
      await lockAiLimit(tx);
      const answer = ask(1);
      await setAiLimit(tx, { limitMicros: 515, changedById: "owner", now });
      return [answer];
    });
    expect(await asking).toBe("month");
  }),
);

it(
  "stops each Chicago day at a tenth, whatever the calls were for",
  inside(async () => {
    await setLimit(1_000);
    const midnight = new Date("2026-12-22T06:00:00Z"),
      late = minutes(-1, midnight);
    await spend(70, late);
    await hold(30, { lane: "staff", at: late });
    expect(await ask(1, { at: late })).toBe("day");
    await hold(100, { at: midnight });
    expect(await ask(1, { lane: "words", at: midnight })).toBe("day");
  }),
);

it(
  "stops words at four fifths of the month, and nothing else",
  inside(async () => {
    await setLimit(1_000);
    await spend(795);
    await hold(5, { lane: "words" });
    expect(await ask(1, { lane: "words" })).toBe("words");
    await hold(1, { lane: "pictures" });
    await hold(1, { lane: "staff" });
  }),
);

it(
  "sets nothing aside until there is a limit",
  inside(async () => {
    expect(await ask(0)).toBe("month");
    expect(await db.aiHold.count()).toBe(0);
  }),
);
