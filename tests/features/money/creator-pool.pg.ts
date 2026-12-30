import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import pg from "pg";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { PoolReply } from "../../../src/features/money/creator-pool.ts";
import { splitStarts } from "../../../src/features/money/split.ts";
import { answerPool, askPool, dealsOf, poolAskFor, poolFor } from "../../../src/features/money/store/creator-pool.ts";
import { answerShares, askForShares, forgetAsks } from "../../../src/features/money/store/shares.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What a studio gives creators (Slice 10a spec, 7.1 and 8.1): everyone who shares its money agrees, one question at a time, and it starts the month after.

let database: TestDatabase,
  db: TestDatabase["prisma"],
  sql: pg.Client,
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});

const at = new Date("2027-03-10T12:00:00Z"),
  noon = () => new TestClock("2027-03-10T12:00:00Z"),
  clockAt = (when: string) => new TestClock(when);
const LEDGER = "SELECT pg_advisory_xact_lock(hashtextextended('money:ledger', 0))";
const row = (askId: string, table = "PoolAsk") => `SELECT id FROM "${table}" WHERE id = '${askId}' FOR UPDATE`;
const TEN = { percent: 10, clips: 70 },
  TWENTY = { percent: 20, clips: 50 },
  OFF = { percent: 0, clips: 70 };

async function person() {
  const id = "pooler" + String(++made).padStart(3, "0");
  await db.user.create({
    data: {
      id,
      name: "Private name",
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2015-01-01"),
      makerPage: { create: { handle: id, name: "Page of " + id } },
    },
  });
  return id;
}
async function maker() {
  const makerUserId = await person(),
    publicId = "pools" + [...String(made).padStart(5, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
  await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  return makerUserId;
}
const askShares = (studio: string, shares: Record<string, number>, clock = noon()) =>
  asRequest(db, () =>
    askForShares(
      studio,
      Object.entries(shares).map(([handle, percent]) => ({ handle, percent })),
      clock,
    ),
  );
/** Shares everyone has said yes to. They count from the month after `when`. */
async function share(studio: string, shares: Record<string, number>, when = "2027-02-10T12:00:00Z") {
  const clock = clockAt(when),
    answer = await askShares(studio, shares, clock);
  if (!("asked" in answer)) throw new Error(answer.problem);
  for (const { userId } of await db.sharePart.findMany({ where: { askId: answer.asked, answer: null } }))
    await asRequest(db, () => answerShares(answer.asked, userId, "yes", clock));
}
/** A studio, and the people it has shared its money with since March. */
async function studioOf(...percents: number[]) {
  const studio = await maker(),
    others = await Promise.all(percents.map(() => person()));
  await share(studio, {
    [studio]: 100 - percents.reduce((all, one) => all + one, 0),
    ...Object.fromEntries(others.map((id, n) => [id, percents[n]!])),
  });
  return [studio, ...others] as [string, ...string[]];
}
const ask = (studio: string, deal = TEN, clock = noon()) => asRequest(db, () => askPool(studio, deal, clock));
async function asked(studio: string, deal = TEN, clock = noon()) {
  const answer = await ask(studio, deal, clock);
  if (!("asked" in answer)) throw new Error(answer.problem);
  return answer.asked;
}
const says = (askId: string, who: string, reply: PoolReply, clock = noon()) =>
  asRequest(db, () => answerPool(askId, who, reply, clock));
const answers = async (askId: string) =>
  Object.fromEntries(
    (await db.poolAnswer.findMany({ where: { askId } })).map(({ userId, answer }) => [userId, answer]),
  );
const versions = (studioUserId: string) =>
  db.poolVersion.findMany({
    where: { studioUserId },
    orderBy: { at: "asc" },
    select: { fromPeriod: true, percent: true, clips: true, askId: true },
  });
const stateOf = async (id: string) => (await db.poolAsk.findUniqueOrThrow({ where: { id } })).state;
const deal = async (studio: string, month: string) =>
  (await asRequest(db, () => dealsOf([studio])))(studio, toMonth(month));
const forget = (when: string) => asRequest(db, () => forgetAsks(clockAt(when)));

/** Until this many wait for a lock. Not asked through `sql`: inside its transaction Postgres would give the first answer again. */
async function waits(count: number) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const [found] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (found!.n >= count) return;
    if (Date.now() > end) throw new Error(`${found!.n} wait, not ${count}`);
  }
}
/** Presses that all wait for one lock, and then go on in this order. `meanwhile` runs in the transaction that holds it. */
async function behind<T>(lock: string, presses: (() => Promise<T>)[], meanwhile?: () => unknown) {
  await sql.query("BEGIN");
  const going: Promise<T>[] = [];
  try {
    await sql.query(lock);
    for (const press of presses) {
      going.push(press());
      await waits(going.length);
    }
    await meanwhile?.();
  } finally {
    await sql.query("COMMIT");
  }
  return Promise.all(going);
}

describe("asking", () => {
  it("is agreed at once by someone who shares with nobody, and their yes is kept", async () => {
    const studio = await maker(),
      answer = await ask(studio),
      id = (answer as { asked: string }).asked;
    expect(answer).toEqual({ asked: expect.any(String), agreed: true });
    expect([await stateOf(id), await answers(id)]).toEqual(["agreed", { [studio]: "yes" }]);
    expect(await versions(studio)).toEqual([{ fromPeriod: "2027-04", ...TEN, askId: id }]);
    expect([await deal(studio, "2027-03"), await deal(studio, "2027-04")]).toEqual([null, TEN]);
  });

  it("lets the last of two in one month count, and turns off the same way", async () => {
    const studio = await maker();
    await asked(studio);
    await asked(studio, TWENTY, clockAt("2027-03-20T12:00:00Z"));
    expect(await deal(studio, "2027-04")).toEqual(TWENTY);
    await asked(studio, OFF, clockAt("2027-04-20T12:00:00Z"));
    expect([await deal(studio, "2027-04"), await deal(studio, "2027-05")]).toEqual([TWENTY, OFF]);
  });

  it("changes nothing until everyone who shares has said yes", async () => {
    const [studio, other] = await studioOf(40),
      id = await asked(studio);
    expect(await answers(id)).toEqual({ [studio]: "yes", [other!]: null });
    expect(await versions(studio)).toEqual([]);
    expect(await says(id, other!, "yes")).toBe("agreed");
    expect(await versions(studio)).toEqual([{ fromPeriod: "2027-04", ...TEN, askId: id }]);
  });

  it("asks those who share now and those who will, and a maker with no share says yes as well", async () => {
    const [studio, old] = await studioOf(40),
      next = await person();
    // From April on neither the maker nor the first one has a share.
    await share(studio, { [next]: 100 }, "2027-03-05T12:00:00Z");
    expect(await answers(await asked(studio))).toEqual({ [studio]: "yes", [old!]: null, [next]: null });
  });

  it("waits for nobody who leaves with this month, and can't be asked while someone who stays in the shares closes their account", async () => {
    const [studio, leaver, other] = await studioOf(30, 20);
    await db.user.updateMany({ where: { id: leaver! }, data: { status: "pending_deletion" } });
    expect(await ask(studio)).toEqual({ problem: "leaving" });
    await db.moneyLeaving.create({ data: { userId: leaver!, lastDay: new Date("2027-03-08"), at } });
    expect(await answers(await asked(studio))).toEqual({ [studio]: "yes", [other!]: null });
  });

  it("is for someone who makes games, and refuses what is so already", async () => {
    const studio = await maker();
    expect([await ask(await person()), await ask(studio, OFF), await ask(studio, { percent: 0, clips: 30 })]).toEqual([
      { problem: "missing" },
      { problem: "same" },
      { problem: "same" },
    ]);
    await asked(studio);
    expect(await ask(studio)).toEqual({ problem: "same" });
    expect(await ask(studio, { percent: 10, clips: 50 })).toMatchObject({ agreed: true });
  });

  it("asks once when it is pressed twice", async () => {
    const [studio] = await studioOf(40),
      both = await behind(LEDGER, [() => ask(studio), () => ask(studio, TWENTY)]);
    expect(both).toEqual([
      { asked: expect.any(String), agreed: false },
      { problem: "open", id: (both[0] as { asked: string }).asked },
    ]);
  });
});

describe("one question about money at a time", () => {
  it("refuses the pool while shares are asked, and shares while the pool is", async () => {
    const [studio, other] = await studioOf(40),
      shares = (await askShares(studio, { [studio]: 70, [other!]: 30 })) as { asked: string };
    expect(await ask(studio)).toEqual({ problem: "shares" });
    await asRequest(db, () => answerShares(shares.asked, studio, "take_back", noon()));
    const id = await asked(studio);
    expect(await askShares(studio, { [studio]: 80, [other!]: 20 })).toEqual({ problem: "pool" });
    await says(id, studio, "take_back");
    // The shares were asked today and not answered, so they can be asked again tomorrow.
    expect(await askShares(studio, { [studio]: 80, [other!]: 20 }, clockAt("2027-03-11T12:00:00Z"))).toEqual({
      asked: expect.any(String),
    });
  });

  it("lets one of the two in when both are asked in the same moment", async () => {
    for (const poolFirst of [true, false]) {
      const [studio, other] = await studioOf(40),
        presses = [
          () => ask(studio),
          () => askShares(studio, { [studio]: 70, [other!]: 30 }),
        ] as (() => Promise<unknown>)[];
      const [first, second] = await behind(LEDGER, poolFirst ? presses : presses.toReversed());
      expect(first).toMatchObject({ asked: expect.any(String) });
      expect(second).toEqual({ problem: poolFirst ? "pool" : "shares" });
    }
  });

  it("waits for the last yes to the other question, and then asks", async () => {
    const [studio, other] = await studioOf(40),
      id = await asked(studio);
    // The last yes is in, and not yet there for anyone to read.
    const [shares] = await behind(row(id), [() => askShares(studio, { [studio]: 70, [other!]: 30 })], async () => {
      await sql.query(
        `UPDATE "PoolAnswer" SET answer = 'yes', "answeredAt" = now() WHERE "askId" = $1 AND answer IS NULL`,
        [id],
      );
      await sql.query(
        `INSERT INTO "PoolVersion" (id, "studioUserId", "fromPeriod", percent, clips, "askId", at) VALUES ($1, $2, '2027-04', 10, 70, $1, '2027-03-10T12:00Z')`,
        [id, studio],
      );
      await sql.query(`UPDATE "PoolAsk" SET state = 'agreed', "endedAt" = now() WHERE id = $1`, [id]);
    });
    expect(shares).toEqual({ asked: expect.any(String) });
    const [pool] = await behind(row((shares as { asked: string }).asked, "ShareAsk"), [() => ask(studio, TWENTY)], () =>
      sql.query(`UPDATE "ShareAsk" SET state = 'taken_back', "endedAt" = now() WHERE id = $1`, [
        (shares as { asked: string }).asked,
      ]),
    );
    expect(pool).toEqual({ asked: expect.any(String), agreed: false });
  });
});

describe("answering", () => {
  it("makes one deal of the last two yeses at once", async () => {
    const [studio, second, third] = await studioOf(30, 20),
      id = await asked(studio);
    expect(await behind(row(id), [() => says(id, second!, "yes"), () => says(id, third!, "yes")])).toEqual([
      "open",
      "agreed",
    ]);
    expect(await versions(studio)).toHaveLength(1);
  });

  it.each([
    [["yes", "take_back"], ["agreed", "over"], 1],
    [["take_back", "yes"], ["taken_back", "over"], 0],
    [["yes", "yes"], ["agreed", "agreed"], 1],
  ] as const)("lets the first of %j win, and tells the other", async (replies, ends, deals) => {
    const [studio, other] = await studioOf(40),
      id = await asked(studio);
    expect(
      await behind(
        row(id),
        replies.map(reply => () => says(id, reply === "yes" ? other! : studio, reply)),
      ),
    ).toEqual([...ends]);
    expect(await versions(studio)).toHaveLength(deals);
  });

  it("takes another answer while it is open, and none after", async () => {
    const [studio, second, third] = await studioOf(30, 20),
      id = await asked(studio);
    expect([await says(id, second!, "no"), await says(id, third!, "yes")]).toEqual(["open", "open"]);
    expect(await versions(studio)).toEqual([]);
    expect(await says(id, second!, "yes")).toBe("agreed");
    expect([await says(id, second!, "no"), await says(id, studio, "take_back"), await says(id, third!, "yes")]).toEqual(
      ["over", "over", "agreed"],
    );
    expect(await answers(id)).toEqual({ [studio]: "yes", [second!]: "yes", [third!]: "yes" });
  });

  it("starts the month after the one the last yes lands in, in Chicago", async () => {
    // The last second of March there is already April in UTC.
    const last = "2027-04-01T04:59:59Z",
      first = "2027-04-01T05:00:00Z";
    for (const [end, from] of [
      [last, "2027-04"],
      [first, "2027-05"],
    ] as const) {
      const [studio, other] = await studioOf(40),
        clock = clockAt(last),
        id = await asked(studio, TEN, clock);
      expect(await behind(row(id), [() => says(id, other!, "yes", clock)], () => clock.set(end))).toEqual(["agreed"]);
      expect(await versions(studio)).toEqual([{ fromPeriod: from, ...TEN, askId: id }]);
    }
  });

  it("goes by the database's clock when nobody hands it one, and by the end of the wait", async () => {
    // They have shared since long before today, whatever day that is.
    const studio = await maker(),
      other = await person();
    await share(studio, { [studio]: 60, [other]: 40 }, "2020-01-10T12:00:00Z");
    const { asked: id } = (await asRequest(db, () => askPool(studio, TEN))) as { asked: string },
      time = async () => (await sql.query<{ at: Date }>("SELECT clock_timestamp() AS at")).rows[0]!.at.getTime();
    let waited = 0;
    expect(
      await behind(row(id), [() => asRequest(db, () => answerPool(id, other, "yes"))], async () => {
        await sql.query("SELECT pg_sleep(0.05)");
        waited = await time();
      }),
    ).toEqual(["agreed"]);
    const over = await time(),
      version = await db.poolVersion.findUniqueOrThrow({ where: { askId: id } });
    // Both sides are the database's own, so this computer's clock has no part in it.
    expect(version.at.getTime()).toBeGreaterThanOrEqual(waited);
    expect(version.at.getTime()).toBeLessThanOrEqual(over);
    expect(version.fromPeriod).toBe(splitStarts(version.at.getTime()));
  });

  it("can't finish while someone in it closes their account, and can once they stay", async () => {
    const [studio, second, third] = await studioOf(30, 20),
      id = await asked(studio);
    const stuck = async () => (await asRequest(db, () => poolAskFor(id, third!, noon())))?.stuck;
    await says(id, second!, "yes");
    await db.user.update({ where: { id: second! }, data: { status: "pending_deletion" } });
    expect([await stuck(), await says(id, third!, "yes"), await stateOf(id)]).toEqual([true, "stuck", "open"]);
    await db.user.update({ where: { id: second! }, data: { status: "active" } });
    expect([await stuck(), await says(id, third!, "yes")]).toEqual([false, "agreed"]);
  });

  it("is for those it names, and only the asker takes it back, and never says no", async () => {
    const [studio, other] = await studioOf(40),
      stranger = await person(),
      id = await asked(studio);
    expect([
      await says(id, other!, "take_back"),
      await says(id, studio, "no"),
      await says("no-such-ask", other!, "yes"),
    ]).toEqual(["missing", "missing", "missing"]);
    await sql.query("BEGIN");
    try {
      await sql.query(row(id));
      // A stranger doesn't wait for the row.
      for (const reply of ["yes", "no", "take_back"] as const) expect(await says(id, stranger, reply)).toBe("missing");
    } finally {
      await sql.query("COMMIT");
    }
    expect(await answers(id)).toEqual({ [studio]: "yes", [other!]: null });
  });
});

describe("after a no", () => {
  it("asks nobody for 7 whole days, not even those who said yes, whatever the deal is", async () => {
    const [studio, second, third] = await studioOf(30, 20),
      id = await asked(studio);
    const last = clockAt("2027-03-18T04:59:59Z"),
      first = clockAt("2027-03-18T05:00:00Z"),
      again = async (clock: TestClock) => (await asRequest(db, () => poolFor(studio, studio, clock)))?.again;
    await says(id, second!, "no");
    await says(id, third!, "yes");
    // Taking the question back takes no answer back.
    await says(id, studio, "take_back");
    expect([await ask(studio, TWENTY, last), await again(last)]).toEqual([
      { problem: "wait", from: "2027-03-18" },
      "2027-03-18",
    ]);
    expect(await again(first)).toBeNull();
    expect(await ask(studio, TWENTY, first)).toEqual({ asked: expect.any(String), agreed: false });
  });

  it("says so to nobody but the maker, and holds up neither shares nor another studio", async () => {
    const [studio, other] = await studioOf(40),
      id = await asked(studio),
      another = await maker();
    await says(id, other!, "no");
    await says(id, studio, "take_back");
    expect((await asRequest(db, () => poolFor(studio, other!, noon())))?.again).toBeNull();
    expect(await askShares(studio, { [studio]: 70, [other!]: 30 })).toEqual({ asked: expect.any(String) });
    await share(another, { [another]: 60, [other!]: 40 });
    expect(await ask(another)).toMatchObject({ asked: expect.any(String) });
  });

  it("asks someone who didn't answer again from the next day", async () => {
    const [studio, other] = await studioOf(40),
      id = await asked(studio);
    await says(id, studio, "take_back");
    expect(await ask(studio, TWENTY, clockAt("2027-03-11T05:59:59Z"))).toEqual({ problem: "today" });
    const next = await asked(studio, TWENTY, clockAt("2027-03-11T06:00:00Z"));
    // Someone who did answer can be asked anew that day: nobody waits for them.
    await says(next, other!, "yes", clockAt("2027-03-11T07:00:00Z"));
    expect(await stateOf(next)).toBe("agreed");
    expect(await ask(studio, TEN, clockAt("2027-03-11T08:00:00Z"))).toEqual({
      asked: expect.any(String),
      agreed: false,
    });
  });
});

describe("what is kept", () => {
  it("keeps who was asked only while it counts after a take-back, and who agreed for good", async () => {
    const [studio, second, third] = await studioOf(30, 20),
      old = await asked(studio);
    for (const who of [second!, third!]) await says(old, who, "yes");
    const id = await asked(studio, TWENTY);
    await says(id, third!, "no");
    await says(id, studio, "take_back");
    await forget("2027-03-11T05:59:59Z");
    expect(await answers(id)).toEqual({ [studio]: "yes", [second!]: null, [third!]: "no" });
    await forget("2027-03-11T06:00:00Z");
    expect(await answers(id)).toEqual({ [third!]: "no" });
    await forget("2027-03-18T04:59:59Z");
    expect(await answers(id)).toEqual({ [third!]: "no" });
    // Nobody can look at them meanwhile, not even whoever asked, and the others can't open it at all.
    expect((await asRequest(db, () => poolAskFor(id, studio, noon())))?.people).toEqual([]);
    expect(await asRequest(db, () => poolAskFor(id, third!, noon()))).toBeNull();
    await forget("2027-03-18T05:00:00Z");
    expect([await answers(id), await answers(old)]).toEqual([
      {},
      { [studio]: "yes", [second!]: "yes", [third!]: "yes" },
    ]);
  });

  it.each([
    ["said no", "no"],
    ["said yes", "yes"],
    ["said nothing", null],
  ] as const)(
    "ends an open question 7 whole days after its day when someone %s, so its end tells nobody of a no",
    async (_, reply) => {
      const [studio, second, third] = await studioOf(30, 20),
        id = await asked(studio),
        over = clockAt("2027-03-18T05:00:01Z");
      const seen = (who: string) => asRequest(db, () => poolFor(studio, who, over));
      if (reply) await says(id, second!, reply);
      await forget("2027-03-18T04:59:59Z");
      expect([await stateOf(id), await answers(id)]).toEqual([
        "open",
        { [studio]: "yes", [second!]: reply, [third!]: null },
      ]);
      await forget("2027-03-18T05:00:00Z");
      expect([await stateOf(id), await answers(id)]).toEqual(["taken_back", {}]);
      // Whatever was said, everyone reads the same as in the other two cases, and only the maker reads that it is over.
      const none = { now: null, next: null, from: "2027-04", ask: null, again: null, shares: false };
      expect([await seen(studio), await seen(second!), await seen(third!)] as unknown).toEqual([
        { ...none, yours: true, ended: true },
        { ...none, yours: false, ended: false },
        { ...none, yours: false, ended: false },
      ]);
      expect([await says(id, third!, "yes", over), await versions(studio)]).toEqual(["missing", []]);
      expect(await ask(studio, TEN, over)).toMatchObject({ asked: expect.any(String) });
    },
  );

  it("keeps a later no for its own 7 days after the end, and an older one no longer", async () => {
    const [studio, second, third] = await studioOf(30, 20),
      id = await asked(studio);
    await says(id, second!, "no");
    await says(id, third!, "no", clockAt("2027-03-15T12:00:00Z"));
    await forget("2027-03-18T05:00:00Z");
    expect([await stateOf(id), await answers(id)]).toEqual(["taken_back", { [third!]: "no" }]);
    expect(await ask(studio, TEN, clockAt("2027-03-23T04:59:59Z"))).toEqual({ problem: "wait", from: "2027-03-23" });
    await forget("2027-03-23T04:59:59Z");
    expect(await answers(id)).toEqual({ [third!]: "no" });
    await forget("2027-03-23T05:00:00Z");
    expect(await answers(id)).toEqual({});
    expect(await ask(studio, TEN, clockAt("2027-03-23T05:00:00Z"))).toMatchObject({ asked: expect.any(String) });
  });

  it.each([
    ["yes", "agreed", "over"],
    ["no", "open", "over"],
    ["take_back", "taken_back", "taken_back"],
  ] as const)(
    "counts a %s that comes just before the end, and none that comes at the end",
    async (reply, before, after) => {
      const presser = (studio: string, other: string) => (reply === "take_back" ? studio : other);
      const [studio, other] = await studioOf(40),
        id = await asked(studio),
        last = "2027-03-18T04:59:59Z",
        end = "2027-03-18T05:00:00Z";
      const [said] = await behind<unknown>(row(id), [
        () => says(id, presser(studio, other!), reply, clockAt(last)),
        () => forget(end),
      ]);
      // A no keeps its own days, and the question ends all the same. The other two had ended it by then.
      const kept = { yes: { [studio]: "yes", [other!]: "yes" }, no: { [other!]: "no" }, take_back: {} }[reply];
      expect([said, await stateOf(id), await answers(id)]).toEqual([
        before,
        reply === "yes" ? "agreed" : "taken_back",
        kept,
      ]);
      expect((await db.poolAsk.findUniqueOrThrow({ where: { id } })).endedAt).toEqual(
        new Date(reply === "no" ? end : last),
      );
      expect(await versions(studio)).toEqual(reply === "yes" ? [{ fromPeriod: "2027-04", ...TEN, askId: id }] : []);

      // Asked only now, because an end takes every question of its age with it.
      const [late, slow] = await studioOf(40),
        next = await asked(late, TEN, clockAt("2027-03-18T06:00:00Z")),
        over = "2027-03-26T05:00:00Z";
      const [, heard] = await behind<unknown>(row(next), [
        () => forget(over),
        () => says(next, presser(late, slow!), reply, clockAt(over)),
      ]);
      expect([heard, await stateOf(next), await answers(next), await versions(late)]).toEqual([
        after,
        "taken_back",
        {},
        [],
      ]);
    },
  );

  it("tells the maker for 30 days that their newest question is over, until another is asked", async () => {
    const [studio, other] = await studioOf(40),
      id = await asked(studio);
    const ended = async (who: string, when: string) =>
      (await asRequest(db, () => poolFor(studio, who, clockAt(when))))?.ended;
    expect(await ended(studio, "2027-03-10T12:00:00Z")).toBe(false);
    await says(id, studio, "take_back");
    expect([
      await ended(studio, "2027-04-09T11:59:59Z"),
      await ended(studio, "2027-04-09T12:00:00Z"),
      await ended(other!, "2027-03-10T12:00:00Z"),
    ]).toEqual([true, false, false]);
    const next = await asked(studio, TWENTY, clockAt("2027-03-11T12:00:00Z"));
    expect(await ended(studio, "2027-03-11T12:00:00Z")).toBe(false);
    await says(next, other!, "yes", clockAt("2027-03-11T13:00:00Z"));
    expect(await ended(studio, "2027-03-11T13:00:00Z")).toBe(false);
  });

  it("says that new shares are being asked about to nobody but the maker", async () => {
    const [studio, other] = await studioOf(40);
    expect(await askShares(studio, { [studio]: 70, [other!]: 30 })).toEqual({ asked: expect.any(String) });
    expect([
      (await asRequest(db, () => poolFor(studio, studio, noon())))?.shares,
      (await asRequest(db, () => poolFor(studio, other!, noon())))?.shares,
    ]).toEqual([true, false]);
  });
});

it("shows a studio's deal to those who share its money or are asked, and a no only to the asker", async () => {
  const [studio, second, third] = await studioOf(30, 20),
    stranger = await person(),
    clock = noon();
  const first = await asked(studio, TWENTY, clockAt("2027-02-20T12:00:00Z"));
  for (const who of [second!, third!]) await says(first, who, "yes", clockAt("2027-02-20T12:00:00Z"));
  const id = await asked(studio),
    seen = (who: string) => asRequest(db, () => poolFor(studio, who, clock));
  await says(id, second!, "no");
  const people = (viewer: string, no: string) => [
    { name: "Page of " + studio, you: viewer === studio, asker: true, says: "yes" },
    { name: "Page of " + second, you: viewer === second, asker: false, says: no },
    { name: "Page of " + third, you: viewer === third, asker: false, says: "waiting" },
  ];
  const shown = (viewer: string, no: string) => ({
    yours: viewer === studio,
    now: TWENTY,
    next: TWENTY,
    from: "2027-04",
    again: viewer === studio ? "2027-03-18" : null,
    ended: false,
    shares: false,
    ask: {
      id,
      state: "open",
      asker: "Page of " + studio,
      yours: viewer === studio,
      deal: TEN,
      from: "2027-04",
      stuck: false,
      people: people(viewer, no),
    },
  });
  expect([await seen(studio), await seen(second!), await seen(third!)] as unknown).toEqual([
    shown(studio, "no"),
    shown(second!, "no"),
    shown(third!, "waiting"),
  ]);
  expect([await seen(stranger), await asRequest(db, () => poolAskFor(id, stranger, clock))]).toEqual([null, null]);
  // An agreed one says when it started, whatever month it is read in.
  expect(await asRequest(db, () => poolAskFor(first, third!, clock))).toMatchObject({
    state: "agreed",
    from: "2027-03",
    deal: TWENTY,
  });
});
