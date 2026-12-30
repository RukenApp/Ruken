import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { payHour, sendNext } from "../../../src/features/money/payday.ts";
import type { Payouts } from "../../../src/features/money/ports.ts";
import { inLedger, postEntry, type LedgerLine } from "../../../src/features/money/store/ledger.ts";
import {
  approvePayday,
  buildPayday,
  type PaydayRefused,
  refusedTwice,
  setAside,
  settlePayout,
  stopPayday,
  whoIsPaid,
} from "../../../src/features/money/store/payday.ts";
import type { PayoutState, PayRunState } from "../../../src/lib/server/generated/prisma/client.ts";
import { asRequest, booksIn, stoppingAt } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Sending March 2027's list. It may go from Thursday 15 April on, which begins at 05:00 UTC in Chicago.

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

type Send = Parameters<Payouts["send"]>[0];
type Said = Awaited<ReturnType<Payouts["send"]>>;
/** Everything the provider was asked to send, in order. */
let sends: Send[];
beforeEach(async () => {
  sends = [];
  await books.clear();
  await empty(db, "PayRun", "PayoutWay", "PayoutPerson", "AccountHold", "StaffAsk", "StaffSwitch");
});

const MARCH = toMonth("2027-03"),
  EARLY = new Date("2027-03-20T12:00:00Z"),
  ELEVENTH = new Date("2027-04-11T16:00:00Z"),
  PAYDAY = new Date("2027-04-15T16:00:00Z"),
  NEXT_HOUR = new Date("2027-04-15T17:00:00Z");
const at = (now: Date) => new TestClock(now.toISOString());
const root = { auth: { production: false } } as never;
let made = 0;

/** An adult with a bank, a passed check and a form that is done. */
async function payee() {
  const userId = await books.person();
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
  await db.payoutPerson.create({ data: { userId, check: "passed", tax: "done" } });
  await db.payoutWay.create({
    data: { id: "way-of-" + userId, userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: EARLY },
  });
  return userId;
}
/** March is final, someone asked for its list on the 11th, and someone else said yes. */
async function agreed(...owed: [userId: string, cents: number][]) {
  await books.final(MARCH, ...owed);
  return list();
}
const list = (askId = "ask" + ++made) =>
  asRequest(db, () =>
    inLedger(async tx => {
      const built = await buildPayday(tx, askId, "staff", { readyCents: 10_000_00, heardAt: ELEVENTH }, at(ELEVENTH));
      await tx.staffAsk.create({
        data: {
          id: askId,
          kind: "payday",
          why: "March is final.",
          askedById: "staff",
          askedAt: ELEVENTH,
          answer: "yes",
          answeredById: "second",
          answeredAt: ELEVENTH,
        },
      });
      await approvePayday(tx, askId, built, { userId: "second", alone: false }, at(ELEVENTH));
      return built;
    }),
  );
const stop = (id: string) =>
  asRequest(db, () => inLedger(tx => stopPayday(tx, { id }, "The bank is closed.", "stopper", at(PAYDAY))));
const moves = (...lines: LedgerLine[]) =>
  asRequest(db, () =>
    inLedger(async tx => {
      await tx.ledgerPeriod.createMany({ data: { period: "2027-04" }, skipDuplicates: true });
      await postEntry(tx, { key: `fix:${++made}`, period: toMonth("2027-04"), kind: "correction", lines });
    }),
  );
const paused = (off: boolean) =>
  db.staffSwitch.upsert({
    where: { name: "payouts" },
    create: { name: "payouts", off, why: "", byId: "staff", at: PAYDAY },
    update: { off },
  });

/** One hour's run, with a provider that says yes to everything unless `says` has another answer. */
const hour = (
  says: (one: Send) => Said | Promise<Said> = ({ key }) => ({ sent: "co:" + key }),
  { clock = at(PAYDAY), on = db, callMs }: { clock?: TestClock; on?: typeof db; callMs?: number } = {},
) =>
  asRequest(on, () =>
    sendNext(
      root,
      clock,
      {
        ...payoutsOf(root),
        send: async one => {
          sends.push(one);
          return says(one);
        },
      },
      callMs,
    ),
  );
const NONE = { sent: 0, refused: 0, unsure: 0, leftOut: 0, errors: 0, left: 0 };
const settle = (id: string, said: Said) => asRequest(db, () => settlePayout(id, said, at(PAYDAY)));

const payoutOf = (userId: string) => db.payout.findFirstOrThrow({ where: { userId }, orderBy: { createdAt: "desc" } });
const states = async () => (await db.payout.findMany()).map(({ state }) => state).sort();
const runState = async (id: string) => (await db.payRun.findUniqueOrThrow({ where: { id } })).state;
const calls = async (payoutId: string) =>
  (await db.payoutCall.findMany({ where: { payoutId } })).map(({ what, answer }) => what + " " + answer).sort();
const wayOf = (userId: string) => db.payoutWay.findUniqueOrThrow({ where: { id: "way-of-" + userId } });
/** What went wrong is logged, and only by the payout's id. */
async function quietly<T>(work: () => Promise<T>): Promise<[T, string[]]> {
  const log = spyOn(console, "error").mockImplementation(() => {});
  try {
    return [await work(), log.mock.calls.map(words => words.join(" "))];
  } finally {
    log.mockRestore();
  }
}

describe("what may go", () => {
  it("sends everyone once, from the list's day on: a yes on the 11th, and the switch off and on again", async () => {
    const [one, two] = [await payee(), await payee()],
      { runId } = await agreed([one, 3000], [two, 4000]);
    // The last second of the 14th.
    for (const now of [ELEVENTH, new Date("2027-04-15T04:59:59Z")])
      expect(await hour(undefined, { clock: at(now) })).toEqual({ did: NONE, failed: [] });
    await paused(true);
    expect(await hour()).toEqual({ did: NONE, failed: [] });
    expect([sends, await states(), await runState(runId)]).toEqual([[], ["ready", "ready"], "approved"]);

    await paused(false);
    expect(await hour(undefined, { clock: at(new Date("2027-04-15T05:00:00Z")) })).toEqual({
      did: { ...NONE, sent: 2 },
      failed: [],
    });
    expect(await hour()).toEqual({ did: NONE, failed: [] });
    const [first, second] = [await payoutOf(one), await payoutOf(two)];
    expect(sends.toSorted((a, b) => a.cents - b.cents)).toEqual([
      { key: first.id, person: one, to: { bank: "fake-bank:" + one }, cents: 3000 },
      { key: second.id, person: two, to: { bank: "fake-bank:" + two }, cents: 4000 },
    ]);
    expect(first).toMatchObject({
      state: "sent",
      sentCents: 3000,
      providerId: "co:" + first.id,
      sendingAt: new Date("2027-04-15T05:00:00Z"),
      sentAt: new Date("2027-04-15T05:00:00Z"),
    });
    expect(await calls(first.id)).toEqual(["send asking", "send sent:co:" + first.id]);
    expect(await books.accounts()).toEqual({ "studios:2027-03": 7000, "coinflow:held": -7000 });
    expect(await runState(runId)).toBe("done");
  });

  it("sends nothing of a list nobody agreed to, or that was stopped", async () => {
    await books.final(MARCH, [await payee(), 3000]);
    await asRequest(db, () =>
      inLedger(tx => buildPayday(tx, "asked", "staff", { readyCents: 3000, heardAt: ELEVENTH }, at(ELEVENTH))),
    );
    await hour();
    expect(await states()).toEqual(["ready"]);
    await stop((await db.payRun.findFirstOrThrow()).id);
    await hour();
    expect([sends, await states()]).toEqual([[], ["left_out"]]);
  });

  it("sends what is still owed, and never more than was listed", async () => {
    const [held, more] = [await payee(), await payee()];
    await agreed([held, 1862_00], [more, 5000]);
    await moves([`maker:${held}:payable`, 412_00n], ["held:one", -412_00n]);
    await moves(["platform:costs", 700n], [`maker:${more}:payable`, -700n]);
    await hour();
    expect(Object.fromEntries(sends.map(({ person, cents }) => [person, cents]))).toEqual({
      [held]: 1450_00,
      [more]: 5000,
    });
    expect(await payoutOf(held)).toMatchObject({ cents: 1862_00, sentCents: 1450_00 });
    expect(await books.accounts()).toMatchObject({
      "held:one": -412_00,
      [`maker:${more}:payable`]: -700,
      "coinflow:held": -1500_00,
    });
  });

  it("leaves out whoever can't be paid any more, with the reason", async () => {
    const who = {
      suspended: await payee(),
      "bank-no": await payee(),
      confirm: await payee(),
      checking: await payee(),
      tax: await payee(),
      nothing: await payee(),
      "no-way": await payee(),
    };
    const fine = await payee(),
      { runId } = await agreed(...[...Object.values(who), fine].map((id): [string, number] => [id, 3000]));
    await db.accountHold.create({
      data: { userId: who.suspended, kind: "for_good", reason: "fraud", fromAt: EARLY, madeById: "staff" },
    });
    await db.payoutWay.update({ where: { id: "way-of-" + who["bank-no"] }, data: { refusedAt: ELEVENTH } });
    await db.payoutWay.update({ where: { id: "way-of-" + who.confirm }, data: { confirmAskedAt: ELEVENTH } });
    await db.payoutPerson.update({ where: { userId: who.checking }, data: { check: "waiting" } });
    await db.payoutPerson.update({ where: { userId: who.tax }, data: { tax: "fix" } });
    await moves([`maker:${who.nothing}:payable`, 3000n], ["held:one", -3000n]);
    await db.payoutWay.delete({ where: { id: "way-of-" + who["no-way"] } });

    expect(await hour()).toEqual({ did: { ...NONE, sent: 1, leftOut: 7 }, failed: [] });
    expect(sends.map(({ person }) => person)).toEqual([fine]);
    for (const [reason, userId] of Object.entries(who)) {
      expect(await payoutOf(userId)).toMatchObject({ state: "left_out", reason, sentCents: null, endedAt: PAYDAY });
      expect((await books.accounts())[`maker:${userId}:payable`] ?? 0).toBe(reason === "nothing" ? 0 : -3000);
    }
    expect(await runState(runId)).toBe("done");
  });

  it.each(["left out at the send", "left out by a Stop"])(
    "keeps no bank for someone whose account is deleted once they are %s",
    async how => {
      const [gone, stays] = [await payee(), await payee()],
        { runId } = await agreed([gone, 3000], [stays, 3000]);
      await db.user.update({ where: { id: gone }, data: { status: "deleted" } });
      // Something else is in the way of both.
      for (const userId of [gone, stays])
        await db.payoutPerson.update({ where: { userId }, data: { check: "failed" } });
      await (how === "left out by a Stop" ? stop(runId) : hour());
      expect([await states(), (await db.payoutWay.findMany()).map(({ userId }) => userId)]).toEqual([
        ["left_out", "left_out"],
        [stays],
      ]);
    },
  );

  it("asks nobody and reads nothing while money is off", async () => {
    // There is no database for it here.
    expect(await sendNext({ auth: { production: true } } as never)).toEqual({ idle: true });
  });
});

describe("what the provider answers first", () => {
  it.each<
    [
      name: string,
      says: () => Said | Promise<Said>,
      answer: string,
      state: PayoutState,
      reason: string | null,
      run: PayRunState,
      failed: string[],
    ]
  >([
    ["a bank that was refused", () => ({ refused: "bank" }), "refused:bank", "failed", "bank", "stopped", []],
    ["a person who was refused", () => ({ refused: "person" }), "refused:person", "failed", "person", "stopped", []],
    ["too little money", () => ({ short: true }), "short", "failed", "short", "stopped", ["short"]],
    ["a key it had before", () => ({ seen: true }), "seen", "sending", null, "approved", ["odd"]],
    ["nothing certain", () => ({ unsure: true }), "unsure", "sending", null, "approved", []],
    ["an error", () => Promise.reject(new Error("no answer")), "unsure", "sending", null, "approved", []],
    ["nothing at all", () => new Promise(() => {}), "unsure", "sending", null, "approved", []],
  ])("is %s", async (_, says, answer, state, reason, run, failed) => {
    const userId = await payee(),
      { runId } = await agreed([userId, 3000]);
    expect(await hour(says, { callMs: 30 })).toEqual({
      did: { ...NONE, [state === "failed" ? "refused" : "unsure"]: 1 },
      failed,
    });
    const payout = await payoutOf(userId);
    expect(payout).toMatchObject({ state, reason, sentCents: 3000, providerId: null });
    expect(await calls(payout.id)).toEqual(["send asking", "send " + answer].sort());
    expect(await books.accounts()).toEqual({
      "studios:2027-03": 3000,
      [state === "failed" ? `maker:${userId}:payable` : "payouts:sending"]: -3000,
    });
    expect([await runState(runId), (await wayOf(userId)).refusedAt]).toEqual([run, reason === "bank" ? PAYDAY : null]);
    // Nothing here asks about it a second time.
    await hour();
    expect(sends).toHaveLength(1);
  });

  it("stops the list when the money runs short, and the next list has everyone", async () => {
    const people = [await payee(), await payee(), await payee()],
      { runId } = await agreed(...people.map((id): [string, number] => [id, 3000]));
    expect(await hour(({ key }) => (sends.length > 1 ? { short: true } : { sent: "co:" + key }))).toEqual({
      did: { ...NONE, sent: 1, refused: 1 },
      failed: ["short"],
    });
    expect([await states(), await runState(runId)]).toEqual([["failed", "left_out", "sent"], "stopped"]);
    expect(await list()).toMatchObject({ count: 2, totalCents: 6000n });
    await hour();
    // A new payout, and so a new key.
    expect([sends.length, new Set(sends.map(({ key }) => key)).size]).toEqual([4, 4]);
  });

  it("settles a payout whose way is gone", async () => {
    const userId = await payee();
    await agreed([userId, 3000]);
    expect(
      await hour(async () => {
        await db.payoutWay.delete({ where: { id: "way-of-" + userId } });
        return { refused: "bank" };
      }),
    ).toEqual({ did: { ...NONE, refused: 1 }, failed: [] });
  });
});

describe("what an hour stops at", () => {
  const some = async (count: number) =>
    agreed(
      ...(await Promise.all(
        Array.from({ length: count }, async (): Promise<[string, number]> => [await payee(), 3000]),
      )),
    );
  const five = () => some(5);

  it("is three in a row with no clear answer, and the next hour goes on with the others", async () => {
    await five();
    expect(await hour(() => ({ unsure: true }))).toEqual({ did: { ...NONE, unsure: 3, left: 2 }, failed: ["silent"] });
    expect(await hour()).toEqual({ did: { ...NONE, sent: 2 }, failed: [] });
    expect(new Set(sends.map(({ key }) => key)).size).toBe(5);
  });

  it("is one answer that can't be right, however many wait", async () => {
    await five();
    expect(await hour(() => ({ seen: true }))).toEqual({ did: { ...NONE, unsure: 1, left: 4 }, failed: ["odd"] });
    expect(await hour(() => ({ seen: true }))).toEqual({ did: { ...NONE, unsure: 1, left: 3 }, failed: ["odd"] });
    expect(sends).toHaveLength(2);
  });

  const problemOf = (made: Promise<unknown>) =>
    made.then(
      () => null,
      (error: PaydayRefused) => error.problem,
    );
  const refusedWays = async () =>
    (await db.payoutWay.findMany({ where: { refusedAt: { not: null } } })).map(({ userId }) => userId).sort();

  it("is five refusals in a row, and then no bank is marked, so the next list has them all", async () => {
    const { runId } = await some(8);
    // One with no clear answer says nothing either way, so it doesn't break the row.
    const [did, logged] = await quietly(() =>
      hour(() => (sends.length === 3 ? { unsure: true } : { refused: "bank" })),
    );
    expect(did).toEqual({ did: { ...NONE, refused: 5, unsure: 1, left: 2 }, failed: ["refused"] });
    expect(logged).toEqual([
      "Refusals that are likelier our mistake than their banks: 5",
      "Payouts with no answer to go by this hour: 1",
    ]);
    expect([await refusedWays(), await runState(runId)]).toEqual([[], "approved"]);
    // Everyone but the one nobody knows about yet, and nobody has to do anything about their bank first.
    await stop(runId);
    expect(await list()).toMatchObject({ count: 7, totalCents: 21000n });
    expect(await hour()).toEqual({ did: { ...NONE, sent: 7 }, failed: [] });
  });

  it("isn't eight refusals with one sent among them, and each of those banks is marked", async () => {
    await some(9);
    expect(await hour(({ key }) => (sends.length === 5 ? { sent: "co:" + key } : { refused: "bank" }))).toEqual({
      did: { ...NONE, sent: 1, refused: 8 },
      failed: [],
    });
    expect(await refusedWays()).toEqual(
      sends
        .filter((_, at) => at !== 4)
        .map(({ person }) => person)
        .sort(),
    );
  });

  it.each([2, 3, 5])(
    "is everyone on the list, %p people, refused for one reason: no bank is marked, and the month can have a new list",
    async count => {
      const { runId } = await some(count);
      const [did] = await quietly(() => hour(() => ({ refused: "bank" })));
      expect(did).toEqual({ did: { ...NONE, refused: count }, failed: ["refused"] });
      expect([await refusedWays(), await runState(runId)]).toEqual([[], "stopped"]);
      expect(await list()).toMatchObject({ count });
      expect(await hour()).toEqual({ did: { ...NONE, sent: count }, failed: [] });
    },
  );

  it("counts a bank and a wallet that were both refused as one reason, so neither is marked", async () => {
    const [one, two] = [await payee(), await payee()],
      id = "way-of-" + two;
    await db.payoutWay.delete({ where: { id } });
    await db.payoutWay.create({
      data: {
        id,
        userId: two,
        kind: "usdc",
        address: "0x" + "0".repeat(40),
        network: "base",
        last4: "0000",
        addedAt: EARLY,
      },
    });
    const { runId } = await agreed([one, 3000], [two, 3000]);
    const [did] = await quietly(() => hour(({ to }) => ({ refused: "bank" in to ? "bank" : "wallet" })));
    expect(did).toEqual({ did: { ...NONE, refused: 2 }, failed: ["refused"] });
    expect([await refusedWays(), await runState(runId)]).toEqual([[], "stopped"]);
    expect(await list()).toMatchObject({ count: 2 });
  });

  it("isn't one person, or two with two reasons: a bad bank is marked, and as nothing was sent the month can have a list without it", async () => {
    const [one, two] = [await payee(), await payee()],
      { runId } = await agreed([one, 3000], [two, 3000]);
    expect(await hour(({ person }) => ({ refused: person === one ? "bank" : "person" }))).toEqual({
      did: { ...NONE, refused: 2 },
      failed: [],
    });
    expect([await refusedWays(), await runState(runId)]).toEqual([[one], "stopped"]);
    const next = await list();
    expect([next.count, next.people.find(({ userId }) => userId === two)]).toMatchObject([1, { state: "ready" }]);
  });

  it("is over for the month once one was sent, and a bad bank waits for the next", async () => {
    const bad = await payee(),
      { runId } = await agreed([bad, 3000], [await payee(), 3000]);
    await hour(({ key, person }) => (person === bad ? { refused: "bank" } : { sent: "co:" + key }));
    expect([await refusedWays(), await runState(runId)]).toEqual([[bad], "done"]);
    expect(await problemOf(list())).toBe("already");
  });

  const sayNo = async (id: string, refused: "bank" | "person" = "bank") => {
    await asRequest(db, () => setAside(id, at(PAYDAY)));
    await settle(id, { refused });
  };
  it.each([
    [1, 1],
    [2, 0],
  ])("weighs %p refusals at a Stop, when the run that sent them stopped before it could", async (count, marked) => {
    const { runId } = await some(3),
      ids = (await db.payout.findMany({ orderBy: { id: "asc" } })).map(({ id }) => id);
    for (const id of ids.slice(0, count)) await sayNo(id);
    expect(await refusedWays()).toEqual([]);
    await stop(runId);
    expect([(await refusedWays()).length, await runState(runId)]).toEqual([marked, "stopped"]);
  });

  it.each<[Said, number]>([
    [{ refused: "bank" }, 0],
    [{ sent: "co" }, 1],
  ])(
    "waits at a Stop for the one that is being asked about, and %p decides what the refusal before it says",
    async (said, marked) => {
      const { runId } = await some(3),
        [first, second] = (await db.payout.findMany({ orderBy: { id: "asc" } })).map(({ id }) => id);
      await sayNo(first!);
      await asRequest(db, () => setAside(second!, at(PAYDAY)));
      await stop(runId);
      expect(await refusedWays()).toEqual([]);
      await settle(second!, said);
      expect((await refusedWays()).length).toBe(marked);
    },
  );

  it("marks a refused bank in the next hour when its own stopped half way, though nobody knows what became of the other payout", async () => {
    const { runId } = await some(2),
      [first, second] = (await db.payout.findMany({ orderBy: { id: "asc" } })).map(({ id }) => id);
    await sayNo(first!);
    await asRequest(db, () => setAside(second!, at(PAYDAY)));
    expect(await hour()).toEqual({ did: NONE, failed: [] });
    expect(await refusedWays()).toEqual([]);
    expect(await hour(undefined, { clock: at(NEXT_HOUR) })).toEqual({ did: NONE, failed: [] });
    expect([(await refusedWays()).length, await runState(runId), sends]).toEqual([1, "approved", []]);
  });

  it("says who was refused on two lists when no bank is to blame, has them on the next list, and forgets it once they were sent something", async () => {
    const userId = await payee(),
      twice = () => asRequest(db, () => refusedTwice()),
      standing = () => asRequest(db, () => inLedger(tx => whoIsPaid(tx, MARCH, at(ELEVENTH))));
    await agreed([userId, 3000]);
    await hour(() => ({ refused: "person" }));
    expect([await standing(), (await twice()).size]).toMatchObject([[{ state: "ready" }], 0]);
    await list();
    await hour(() => ({ refused: "other" }));
    expect([await refusedWays(), await standing(), [...(await twice())]]).toEqual([
      [],
      [{ userId, owedCents: 3000n, state: "pay-no", wayId: "way-of-" + userId }],
      [userId],
    ]);
    expect(await list()).toMatchObject({ count: 1 });
    await hour();
    expect([sends.length, (await twice()).size]).toEqual([3, 0]);
  });

  it("marks a bank that was refused on two lists, also when both were everyone's", async () => {
    const people = [await payee(), await payee()].sort();
    await agreed(...people.map((id): [string, number] => [id, 3000]));
    await quietly(() => hour(() => ({ refused: "bank" })));
    const { runId } = await list();
    expect((await quietly(() => hour(() => ({ refused: "bank" }))))[0]).toEqual({
      did: { ...NONE, refused: 2 },
      failed: ["refused"],
    });
    expect([await refusedWays(), await runState(runId)]).toEqual([people, "stopped"]);
    expect(await problemOf(list())).toBe("nobody");
  });

  it("stops the list also when the others are sent an hour later, so the five don't wait a month", async () => {
    const { runId } = await some(7);
    await quietly(() => hour(() => ({ refused: "bank" })));
    expect(await hour(undefined, { clock: at(NEXT_HOUR) })).toEqual({ did: { ...NONE, sent: 2 }, failed: [] });
    expect([await refusedWays(), await runState(runId)]).toEqual([[], "stopped"]);
    expect(await list()).toMatchObject({ count: 5 });
  });

  it.each<[count: number, run: PayRunState, failed: string[]]>([
    [1, "stopped", []],
    [2, "stopped", ["refused"]],
  ])("ends a list of %p that a run which stopped half way left with nothing on it", async (count, run, failed) => {
    const { runId } = await some(count);
    for (const { id } of await db.payout.findMany({ orderBy: { id: "asc" } })) {
      await asRequest(db, () => setAside(id, at(PAYDAY)));
      await settle(id, { refused: "bank" });
    }
    expect([await runState(runId), await refusedWays()]).toEqual(["approved", []]);
    const [did] = await quietly(() => hour(undefined, { clock: at(NEXT_HOUR) }));
    expect(did).toEqual({ did: NONE, failed });
    expect([await runState(runId), (await refusedWays()).length, sends]).toEqual([run, count === 1 ? 1 : 0, []]);
    // It is ended once, and said once.
    expect(await hour(undefined, { clock: at(NEXT_HOUR) })).toEqual({ did: NONE, failed: [] });
  });

  it("leaves a bank alone that was saved again since it was refused", async () => {
    const userId = await payee(),
      again = {
        id: "again",
        userId,
        kind: "bank" as const,
        token: "fake-bank:" + userId,
        last4: "4417",
        addedAt: new Date(PAYDAY.getTime() + 1000),
      };
    await agreed([userId, 3000]);
    await hour(async () => {
      await db.payoutWay.create({ data: again });
      return { refused: "bank" };
    });
    expect([
      (await wayOf(userId)).refusedAt,
      (await db.payoutWay.findUniqueOrThrow({ where: { id: "again" } })).refusedAt,
    ]).toEqual([PAYDAY, null]);
  });

  it("isn't two, and then two more", async () => {
    await five();
    expect(await hour(({ key }) => (sends.length === 3 ? { sent: "co:" + key } : { unsure: true }))).toEqual({
      did: { ...NONE, sent: 1, unsure: 4 },
      failed: [],
    });
  });

  it("is six minutes, as two are for the looks", async () => {
    await five();
    const clock = at(PAYDAY);
    expect(
      await hour(
        ({ key }) => {
          clock.advance({ minutes: 3 });
          return { sent: "co:" + key };
        },
        { clock },
      ),
    ).toEqual({ did: { ...NONE, sent: 2, left: 3 }, failed: ["time"] });
  });

  it("is a hundred, and that is no failure", async () => {
    const people: [string, number][] = [];
    for (let n = 0; n < 101; n++) people.push([await payee(), 3000]);
    await agreed(...people);
    expect(await hour()).toEqual({ did: { ...NONE, sent: 100, left: 1 }, failed: [] });
    expect(await hour()).toEqual({ did: { ...NONE, sent: 1 }, failed: [] });
  }, 120_000);
});

describe("what happens meanwhile", () => {
  it("holds no lock while the provider is asked", async () => {
    await agreed([await payee(), 3000]);
    let free: unknown;
    await hour(async ({ key }) => {
      free =
        await db.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtextextended('money:ledger', 0)) AS ledger, (SELECT count(*)::int FROM (SELECT 1 FROM "PayRun" FOR UPDATE SKIP LOCKED) r) AS runs,
        (SELECT count(*)::int FROM (SELECT 1 FROM "Payout" FOR UPDATE SKIP LOCKED) p) AS payouts`;
      return { sent: "co:" + key };
    });
    expect(free).toEqual([{ ledger: true, runs: 1, payouts: 1 }]);
  });

  it("sends each once when two runs come at one moment", async () => {
    const { runId } = await agreed([await payee(), 3000], [await payee(), 4000], [await payee(), 5000]);
    const both = await Promise.all([hour(), hour()]);
    expect(both.reduce((all, { did }) => all + (did?.sent ?? 0), 0)).toBe(3);
    expect([sends.length, new Set(sends.map(({ key }) => key)).size, await runState(runId)]).toEqual([3, 3, "done"]);
  });

  it.each<[Said, PayoutState]>([
    [{ sent: "co" }, "sent"],
    [{ refused: "other" }, "failed"],
    [{ short: true }, "failed"],
  ])("settles %p after a Stop, and the list stays stopped", async (said, state) => {
    const { runId } = await agreed([await payee(), 3000], [await payee(), 3000]);
    await hour(async () => {
      await stop(runId);
      return said;
    });
    expect([sends.length, await states()]).toEqual([1, [state, "left_out" as const].sort()]);
    expect(await db.payRun.findUniqueOrThrow({ where: { id: runId } })).toMatchObject({
      state: "stopped",
      why: "The bank is closed.",
    });
  });

  it("begins no other once the switch is off, and leaves out nobody", async () => {
    const { runId } = await agreed([await payee(), 3000], [await payee(), 3000]);
    await hour(async ({ key }) => {
      await paused(true);
      return { sent: "co:" + key };
    });
    expect([sends.length, await states(), await runState(runId)]).toEqual([1, ["ready", "sent"], "approved"]);
    await paused(false);
    await hour();
    expect([sends.length, await states(), await runState(runId)]).toEqual([2, ["sent", "sent"], "done"]);
  });

  // Writes 1 to 4 are the month, the entry, its lines and the call of the first transaction, and 5 to 8 the call, the month, the entry and its
  // lines of the second. So 5 is a stop between the provider's yes and the first thing we write of it.
  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    "asks the provider once, also when a run stops before write %p, and finds later that it was sent",
    async nth => {
      const userId = await payee(),
        before = nth < 5;
      await agreed([userId, 3000]);
      const { id } = await payoutOf(userId);
      const [did, logged] = await quietly(() => hour(undefined, { on: stoppingAt(db, nth, Infinity) }));
      expect(did).toEqual({ did: { ...NONE, errors: 1, left: before ? 1 : 0 }, failed: ["errors"] });
      expect(logged).toEqual([`Payout ${id} stopped: Error`]);
      expect([(await payoutOf(userId)).state, await calls(id), sends.length]).toEqual(
        before ? ["ready", [], 0] : ["sending", ["send asking"], 1],
      );
      expect(await books.accounts()).toEqual({
        "studios:2027-03": 3000,
        [before ? `maker:${userId}:payable` : "payouts:sending"]: -3000,
      });
      await hour();
      expect([sends.length, (await payoutOf(userId)).state]).toEqual([1, before ? "sent" : "sending"]);

      // An hour later the search finds it, and nothing is sent again.
      const port: Payouts = {
        ...payoutsOf(root),
        send: async one => {
          sends.push(one);
          return { sent: "co:" + one.key };
        },
        find: async key => ({ id: "co:" + key, status: "sent" }),
      };
      expect(await asRequest(db, () => payHour(root, at(NEXT_HOUR), port))).toMatchObject({
        did: { looks: { moved: before ? 0 : 1, tried: 0 } },
        failed: [],
      });
      expect(await payoutOf(userId)).toMatchObject({ state: "sent", providerId: "co:" + id });
      expect([sends.length, await books.accounts()]).toEqual([1, { "studios:2027-03": 3000, "coinflow:held": -3000 }]);
    },
  );

  it.each([5, 6, 7, 8])(
    "writes the answer down at a second try when the first one stops before write %p",
    async nth => {
      const userId = await payee();
      await agreed([userId, 3000]);
      expect(await hour(undefined, { on: stoppingAt(db, nth) })).toEqual({ did: { ...NONE, sent: 1 }, failed: [] });
      const { id, state } = await payoutOf(userId);
      expect([state, await calls(id), sends.length]).toEqual(["sent", ["send asking", "send sent:co:" + id], 1]);
      expect(await books.accounts()).toEqual({ "studios:2027-03": 3000, "coinflow:held": -3000 });
    },
  );
});

describe("an answer that comes later", () => {
  /** A payout whose first call got no clear answer. */
  async function unclear() {
    const userId = await payee();
    await agreed([userId, 3000]);
    await hour(() => ({ unsure: true }));
    return (await payoutOf(userId)).id;
  }
  const again = (payoutId: string) =>
    db.payoutCall.create({ data: { payoutId, what: "send", answer: "asking", at: PAYDAY } });

  it.each<[Said, string]>([
    [{ refused: "bank" }, "refused:bank"],
    [{ short: true }, "short"],
  ])("isn't believed when a second try is told %p", async (said, answer) => {
    const id = await unclear();
    await again(id);
    expect(await settle(id, said)).toBe("kept");
    const { state, runId, userId } = await db.payout.findUniqueOrThrow({ where: { id } });
    expect([state, await runState(runId), (await wayOf(userId!)).refusedAt]).toEqual(["sending", "approved", null]);
    expect(await calls(id)).toContain("send " + answer);
    expect(await settle(id, { sent: "co" })).toBe("sent");
  });

  it("changes nothing about one that is settled, and another number is only written down", async () => {
    const id = await unclear();
    expect(await settle(id, { sent: "co" })).toBe("sent");
    const accounts = await books.accounts();
    for (const said of [{ sent: "other" }, { refused: "bank" }, { short: true }] as const)
      expect(await settle(id, said)).toBe("kept");
    expect(await db.payout.findUniqueOrThrow({ where: { id } })).toMatchObject({ state: "sent", providerId: "co" });
    expect([await calls(id), await books.accounts()]).toEqual([
      ["send asking", "send refused:bank", "send sent:co", "send sent:other", "send short", "send unsure"],
      accounts,
    ]);
  });

  it.each<[Said, "sent" | "failed"]>([
    [{ sent: "co" }, "sent"],
    [{ refused: "bank" }, "failed"],
    [{ short: true }, "failed"],
  ])("is the same answer when %p comes a second time, and is kept once", async (said, became) => {
    await agreed([await payee(), 3000]);
    const { id } = await db.payout.findFirstOrThrow();
    await asRequest(db, () => setAside(id, at(PAYDAY)));
    expect([await settle(id, said), await settle(id, said)]).toEqual([became, became]);
    expect(await calls(id)).toHaveLength(2);
  });

  it("isn't taken when it has the number of another payout", async () => {
    const [one, two] = [await payee(), await payee()];
    await agreed([one, 3000], [two, 3000]);
    const [did, logged] = await quietly(() => hour(() => ({ sent: "co" })));
    const kept = await db.payout.findFirstOrThrow({ where: { state: "sending" } });
    expect(did).toEqual({ did: { ...NONE, sent: 1, unsure: 1 }, failed: ["odd"] });
    expect(logged).toEqual([
      `Payout ${kept.id} came back with the number of another one`,
      "Payouts with no answer to go by this hour: 1",
    ]);
    expect(await calls(kept.id)).toEqual(["send asking", "send sent:co"]);
  });
});
