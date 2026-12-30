import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import pg from "pg";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { ShareReply, WantedShare } from "../../../src/features/money/shares.ts";
import {
  answerShares,
  askForShares,
  endBlockedAsks,
  forgetAsks,
  publicSplit,
  shareAskFor,
  sharedWith,
  splitsOf,
  studioShares,
  takeShareChange,
} from "../../../src/features/money/store/shares.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Who shares a studio's money (spec, 5.1 and 5.2): nothing changes without every yes, and never in a month that has begun.

let database: TestDatabase,
  db: TestDatabase["prisma"],
  sql: pg.Client,
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
  await db.user.create({
    data: {
      id: "ruken-custodian",
      name: "Ruken",
      email: "custodian@test.ruken.invalid",
      makerPage: { create: { handle: "ruken-itself", name: "Ruken" } },
    },
  });
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});

const at = new Date("2027-03-10T12:00:00Z"),
  noon = () => new TestClock("2027-03-10T12:00:00Z");
const LEDGER = "SELECT pg_advisory_xact_lock(hashtextextended('money:ledger', 0))";
const row = (askId: string) => `SELECT id FROM "ShareAsk" WHERE id = '${askId}' FOR UPDATE`;

/** Someone with a page. Their id is their address too, and their page is called `Page of` it. */
async function person({
  listed = true,
  adultOn = new Date("2015-01-01"),
}: { listed?: boolean; adultOn?: Date | null } = {}) {
  const id = "sharer" + String(++made).padStart(3, "0");
  await db.user.create({
    data: {
      id,
      name: "Private name",
      email: id + "@test.ruken.invalid",
      adultOn,
      makerPage: { create: { handle: id, name: "Page of " + id, listed } },
    },
  });
  return id;
}
/** Someone with a game, which is live when `out`. */
async function maker({ out = false } = {}) {
  const makerUserId = await person(),
    publicId = "share" + [...String(made).padStart(5, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
  const { id: gameId } = await db.game.create({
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
  if (out) {
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: at,
      },
    });
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id } });
  }
  return makerUserId;
}
const follow = (followerId: string, makerId: string) =>
  db.makerFollow.create({ data: { followerId, makerId, followedAt: at } });
const friends = (one: string, two: string) => Promise.all([follow(one, two), follow(two, one)]);
const block = (userId: string, otherId: string) =>
  db.personLimit.create({ data: { userId, otherId, kind: "block", madeAt: at } });

type Lines = Record<string, number>;
const lines = (shares: Lines): WantedShare[] =>
  Object.entries(shares).map(([handle, percent]) => ({ handle, percent }));
const ask = (who: string, shares: Lines, clock = noon(), instead: string | null = null) =>
  asRequest(db, () => askForShares(who, lines(shares), clock, instead));
/** Asks, and expects that to work. */
async function asked(who: string, shares: Lines, clock = noon(), instead: string | null = null) {
  const answer = await ask(who, shares, clock, instead);
  if (!("asked" in answer)) throw new Error(answer.problem);
  return answer.asked;
}
const says = (askId: string, who: string, reply: ShareReply, clock = noon()) =>
  asRequest(db, () => answerShares(askId, who, reply, clock));
/** Asks, and everyone says yes. */
async function agreed(who: string, shares: Lines, clock = noon()) {
  const id = await asked(who, shares, clock);
  for (const { userId } of await db.sharePart.findMany({ where: { askId: id, answer: null } }))
    await says(id, userId, "yes", clock);
  expect(await db.shareAsk.findUnique({ where: { id } })).toMatchObject({ state: "agreed" });
  return id;
}
const shares = async (who: string, month: string): Promise<Lines> =>
  Object.fromEntries(
    (await asRequest(db, () => splitsOf([who])))(who, toMonth(month)).map(({ userId, percent }) => [userId, percent]),
  );
const versions = (studioUserId: string) =>
  db.splitVersion.findMany({
    where: { studioUserId },
    orderBy: { at: "asc" },
    select: { fromPeriod: true, askId: true },
  });
const answers = async (askId: string) =>
  Object.fromEntries((await db.sharePart.findMany({ where: { askId } })).map(({ userId, answer }) => [userId, answer]));

/** Until this many wait for a lock. Not asked through `sql`: inside its transaction Postgres would give the first answer again. */
async function waits(count: number) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const [found] = await db.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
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
  it("starts nothing by itself: the asker has said yes and the others are asked", async () => {
    const studio = await maker(),
      other = await person();
    const id = await asked(studio, { [studio]: 60, ["@" + other.toUpperCase()]: 40 });
    expect(await answers(id)).toEqual({ [studio]: "yes", [other]: null });
    expect(await shares(studio, "2027-04")).toEqual({ [studio]: 100 });
    expect(await versions(studio)).toEqual([]);
  });

  it("finds the asker without an address", async () => {
    const studio = await maker(),
      other = await person();
    await db.makerPage.delete({ where: { userId: studio } });
    const answer = await asRequest(db, () =>
      askForShares(
        studio,
        [
          { handle: null, percent: 60 },
          { handle: other, percent: 40 },
        ],
        noon(),
      ),
    );
    expect(answer).toEqual({ asked: expect.any(String) });
  });

  it("refuses shares that don't add up, and writes nothing", async () => {
    const studio = await maker(),
      other = await person();
    const refused: [Lines, string][] = [
      [{ [studio]: 60, [other]: 39 }, "sum"],
      [{ [studio]: 60, [other]: 41 }, "sum"],
      [{ [studio]: 100 }, "same"],
      [{}, "nobody"],
      [{ [studio]: 100, [other]: 0 }, "percent"],
      [{ [studio]: 59.5, [other]: 40.5 }, "percent"],
      [{ [other]: 50, ["@" + other]: 50 }, "twice"],
      [Object.fromEntries(Array.from({ length: 11 }, (_, n) => ["nobody" + n, 9])), "too-many"],
    ];
    for (const [wanted, problem] of refused)
      expect(await ask(studio, wanted), JSON.stringify(wanted)).toEqual({ problem } as never);
    expect(await db.shareAsk.count({ where: { studioUserId: studio } })).toBe(0);
  });

  it("says one thing of everyone who can't be added, so nobody learns that they were blocked", async () => {
    const studio = await maker(),
      [blocker, blocked, onHold, closed, unlisted] = [
        await person(),
        await person(),
        await person(),
        await person(),
        await person({ listed: false }),
      ];
    await block(blocker, studio);
    await block(studio, blocked);
    await db.accountHold.create({
      data: { userId: onHold, kind: "for_good", reason: "scam", fromAt: at, madeById: "staff" },
    });
    await db.user.update({ where: { id: closed }, data: { status: "pending_deletion" } });
    for (const who of [blocker, blocked, onHold, closed, unlisted, "ruken-itself", "nobody-here", ""])
      expect(await ask(studio, { [studio]: 60, [who]: 40 }), who).toEqual({ problem: "person" });
    // A hold that is over stops nobody.
    const back = await person();
    await db.accountHold.create({
      data: { userId: back, kind: "days", reason: "scam", fromAt: new Date(0), until: at, madeById: "staff" },
    });
    expect(await ask(studio, { [studio]: 60, [back]: 40 })).toEqual({ asked: expect.any(String) });
  });

  it("keeps someone who shares already, also when they blocked the maker since", async () => {
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 });
    await block(other, studio);
    expect(await ask(studio, { [studio]: 70, [other]: 30 })).toEqual({ asked: expect.any(String) });
  });

  it("is for someone who makes games, and one ask at a time", async () => {
    const studio = await maker(),
      other = await person();
    expect(await ask(other, { [other]: 60, [studio]: 40 })).toEqual({ problem: "missing" });
    const both = await behind(LEDGER, [
      () => ask(studio, { [studio]: 60, [other]: 40 }),
      () => ask(studio, { [studio]: 50, [other]: 50 }),
    ]);
    expect(both).toEqual([
      { asked: expect.any(String) },
      { problem: "open", id: (both[0] as { asked: string }).asked },
    ]);
    expect(await db.shareAsk.count({ where: { studioUserId: studio } })).toBe(1);
  });

  it("lets only a friend, or someone who shares with them, ask someone under 18", async () => {
    const studio = await maker(),
      teen = await person({ adultOn: new Date("2030-01-01") }),
      unknown = await person({ adultOn: null });
    for (const who of [teen, unknown])
      expect(await ask(studio, { [studio]: 60, [who]: 40 }), who).toEqual({ problem: "person" });
    // One follow makes no friends.
    await follow(studio, teen);
    expect(await ask(studio, { [studio]: 60, [teen]: 40 })).toEqual({ problem: "person" });
    await follow(teen, studio);
    const other = await maker();
    await agreed(studio, { [studio]: 40, [teen]: 40, [other]: 20 });
    // The two share the studio's money from next month on, so `other` can ask them without being a friend.
    expect(await ask(other, { [other]: 60, [teen]: 40 })).toEqual({ asked: expect.any(String) });
    // Someone who shares already is asked whatever became of the friendship.
    await db.makerFollow.deleteMany({ where: { followerId: teen } });
    expect(await ask(studio, { [studio]: 50, [teen]: 30, [other]: 20 })).toEqual({ asked: expect.any(String) });
  });

  it("asks nobody again for 7 whole days after their no, whatever the maker does", async () => {
    const studio = await maker(),
      [other, next] = [await person(), await person()],
      id = await asked(studio, { [studio]: 60, [other]: 40 });
    const last = new TestClock("2027-03-18T04:59:59Z"),
      first = new TestClock("2027-03-18T05:00:00Z"),
      anew = { [studio]: 70, [other]: 30 };
    const wait = { problem: "wait", names: ["Page of " + other], from: "2027-03-18" } as never;
    await says(id, other, "no");
    expect([await says(id, studio, "again", last), await ask(studio, anew, last, id)]).toEqual(["wait", wait]);
    expect(await answers(id)).toEqual({ [studio]: "yes", [other]: "no" });
    // Taking the ask back takes no answer back.
    await says(id, studio, "take_back");
    expect(await ask(studio, anew, last)).toEqual(wait);
    const without = await asked(studio, { [studio]: 80, [next]: 20 }, last);
    expect(await ask(studio, anew, first, without)).toEqual({ asked: expect.any(String) });
    // Another maker never hears of that no.
    const stranger = await maker();
    expect(await ask(stranger, { [stranger]: 60, [other]: 40 })).toEqual({ asked: expect.any(String) });
  });

  it("asks someone who shares already again from the next day, so one no doesn't hold the shares still", async () => {
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 });
    const id = await asked(studio, { [studio]: 100 });
    await says(id, other, "no");
    const last = new TestClock("2027-03-11T05:59:59Z"),
      next = new TestClock("2027-03-11T06:00:00Z");
    expect(await ask(studio, { [studio]: 90, [other]: 10 }, last, id)).toMatchObject({
      problem: "wait",
      from: "2027-03-11",
    });
    expect((await asRequest(db, () => shareAskFor(id, studio, last)))?.again).toBe("2027-03-11");
    expect([await says(id, studio, "again", last), await says(id, studio, "again", next)]).toEqual(["wait", "open"]);
    // Someone new who says no with them still has their 7 days.
    const third = await person(),
      both = await asked(studio, { [studio]: 50, [other]: 30, [third]: 20 }, next, id);
    for (const who of [other, third]) await says(both, who, "no", next);
    const after = new TestClock("2027-03-12T12:00:00Z"),
      without = await asked(studio, { [studio]: 90, [other]: 10 }, after, both);
    expect(await ask(studio, { [studio]: 70, [other]: 10, [third]: 20 }, after, without)).toMatchObject({
      problem: "wait",
      names: ["Page of " + third],
      from: "2027-03-19",
    });
  });

  it("asks 5 new people a day at most, over all of the day's asks", async () => {
    const studio = await maker(),
      [old, a, b, c, d, e, f] = [
        await person(),
        await person(),
        await person(),
        await person(),
        await person(),
        await person(),
        await person(),
      ];
    await agreed(studio, { [studio]: 90, [old]: 10 }, new TestClock("2027-02-10T12:00:00Z"));
    const people = (...ids: string[]): Lines => ({
      [studio]: 90 - 10 * ids.length,
      [old]: 10,
      ...Object.fromEntries(ids.map(id => [id, 10])),
    });
    expect(await ask(studio, people(a, b, c, d, e, f))).toEqual({ problem: "fresh" });
    // Someone who shares already is never new.
    const first = await asked(studio, people(a, b, c));
    expect(await ask(studio, people(d, e, f), noon(), first)).toEqual({ problem: "fresh" });
    // The same person twice is one person, and an ask that was taken back still counts.
    const second = await asked(studio, people(a, d, e), noon(), first);
    for (const id of [old, a, d, e]) await says(second, id, "yes");
    // A yes since makes nobody less new.
    const last = new TestClock("2027-03-11T05:59:59Z"),
      next = new TestClock("2027-03-11T06:00:00Z");
    expect(await ask(studio, people(a, d, e, f), last)).toEqual({ problem: "fresh" });
    expect(await ask(studio, people(a, d, e, f), next)).toEqual({ asked: expect.any(String) });
  });

  it("says that shares can't change while someone who has one closes their account", async () => {
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 });
    await db.user.update({ where: { id: other }, data: { status: "pending_deletion" } });
    for (const wanted of [{ [studio]: 70, [other]: 30 }, { [studio]: 100 }])
      expect(await ask(studio, wanted)).toEqual({ problem: "leaving" });
  });

  it("refuses a page that knew of other agreed shares", async () => {
    const studio = await maker(),
      other = await person(),
      first = await agreed(studio, { [studio]: 60, [other]: 40 });
    const from = (knew: string | null) =>
      asRequest(db, () => askForShares(studio, lines({ [studio]: 70, [other]: 30 }), noon(), null, knew));
    expect(await from(null)).toEqual({ problem: "open", id: first });
    expect(await from(first)).toEqual({ asked: expect.any(String) });
  });

  it("names nobody whose purge was running", async () => {
    const studio = await maker(),
      other = await person();
    const [answer] = await behind(LEDGER, [() => ask(studio, { [studio]: 60, [other]: 40 })], () =>
      sql.query(`UPDATE "User" SET status = 'deleted' WHERE id = $1`, [other]),
    );
    expect(answer).toEqual({ problem: "person" });
    expect(await db.sharePart.count({ where: { userId: other } })).toBe(0);
  });

  it("goes by the month the wait for the ledger ended in", async () => {
    const studio = await maker(),
      [leaver, other] = [await person(), await person()],
      clock = new TestClock("2027-03-31T12:00:00Z");
    await agreed(studio, { [studio]: 60, [leaver]: 40 }, clock);
    // Their last day is in April, so they still have their share in April, and none from May on.
    await db.moneyLeaving.create({ data: { userId: leaver, lastDay: new Date("2027-04-02"), at } });
    const [answer] = await behind(LEDGER, [() => ask(studio, { [studio]: 50, [other]: 50 }, clock)], () =>
      clock.set("2027-04-01T05:00:00Z"),
    );
    expect(await answers((answer as { asked: string }).asked)).toEqual({ [studio]: "yes", [other]: null });
  });
});

describe("answering", () => {
  it("starts the new shares with the last yes, from the month after", async () => {
    const studio = await maker(),
      [second, third] = [await person(), await person()];
    const id = await asked(studio, { [studio]: 50, [second]: 30, [third]: 20 });
    expect(await says(id, second, "yes")).toBe("open");
    expect(await versions(studio)).toEqual([]);
    expect(await says(id, third, "yes")).toBe("agreed");
    expect(await versions(studio)).toEqual([{ fromPeriod: "2027-04", askId: id }]);
    expect(await shares(studio, "2027-03")).toEqual({ [studio]: 100 });
    expect(await shares(studio, "2027-04")).toEqual({ [studio]: 50, [second]: 30, [third]: 20 });
  });

  it("asks someone who loses their share, and gives them none once they said yes", async () => {
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 });
    const id = await asked(studio, { [studio]: 100 }, new TestClock("2027-04-10T12:00:00Z"));
    expect(await answers(id)).toEqual({ [studio]: "yes", [other]: null });
    expect(await says(id, other, "yes", new TestClock("2027-04-11T12:00:00Z"))).toBe("agreed");
    expect([await shares(studio, "2027-04"), await shares(studio, "2027-05")]).toEqual([
      { [studio]: 60, [other]: 40 },
      { [studio]: 100 },
    ]);
  });

  it("makes one split of the last two yeses at once", async () => {
    const studio = await maker(),
      [second, third] = [await person(), await person()];
    const id = await asked(studio, { [studio]: 50, [second]: 30, [third]: 20 });
    expect(await behind(row(id), [() => says(id, second, "yes"), () => says(id, third, "yes")])).toEqual([
      "open",
      "agreed",
    ]);
    expect(await versions(studio)).toHaveLength(1);
  });

  it.each([
    [["yes", "take_back"], ["agreed", "over"], 1],
    [["take_back", "yes"], ["taken_back", "over"], 0],
  ] as const)("lets the first of %j win, and tells the other", async (replies, ends, split) => {
    const studio = await maker(),
      other = await person(),
      id = await asked(studio, { [studio]: 60, [other]: 40 });
    expect(
      await behind(
        row(id),
        replies.map(reply => () => says(id, reply === "yes" ? other : studio, reply)),
      ),
    ).toEqual([...ends]);
    expect(await versions(studio)).toHaveLength(split);
    expect(await answers(id)).toEqual({ [studio]: "yes", [other]: split ? "yes" : null });
  });

  it.each([
    [["yes", "again"], ["agreed", "over"], 1],
    [["again", "yes"], ["open", "open"], 0],
  ] as const)("never counts a yes from before the ask was made again: %j", async (replies, ends, split) => {
    const studio = await maker(),
      [second, third] = [await person(), await person()],
      id = await asked(studio, { [studio]: 50, [second]: 30, [third]: 20 });
    await says(id, second, "yes");
    expect(
      await behind(
        row(id),
        replies.map(reply => () => says(id, reply === "yes" ? third : studio, reply)),
      ),
    ).toEqual([...ends]);
    expect(await versions(studio)).toHaveLength(split);
    expect(await answers(id)).toEqual({ [studio]: "yes", [second]: split ? "yes" : null, [third]: "yes" });
  });

  it("counts from the month after the one the last yes lands in, in Chicago", async () => {
    // The last second of March there is already April in UTC.
    const last = "2027-04-01T04:59:59Z",
      first = "2027-04-01T05:00:00Z";
    for (const [end, from] of [
      [last, "2027-04"],
      [first, "2027-05"],
    ] as const) {
      const studio = await maker(),
        other = await person(),
        clock = new TestClock(last),
        id = await asked(studio, { [studio]: 60, [other]: 40 }, clock);
      expect(await behind(row(id), [() => says(id, other, "yes", clock)], () => clock.set(end))).toEqual(["agreed"]);
      expect(await versions(studio)).toEqual([{ fromPeriod: from, askId: id }]);
    }
  });

  it("takes another answer while the ask is open, and none after", async () => {
    const studio = await maker(),
      other = await person(),
      id = await asked(studio, { [studio]: 60, [other]: 40 });
    expect(await says(id, other, "no")).toBe("open");
    expect(await shares(studio, "2027-04")).toEqual({ [studio]: 100 });
    expect(await says(id, other, "yes")).toBe("agreed");
    // The same yes again is that yes, and nothing else is heard any more.
    expect(await says(id, other, "yes")).toBe("agreed");
    for (const [who, reply] of [
      [other, "no"],
      [studio, "take_back"],
      [studio, "again"],
    ] as const)
      expect(await says(id, who, reply), reply).toBe("over");
    expect([await versions(studio), await answers(id)]).toEqual([
      [{ fromPeriod: "2027-04", askId: id }],
      { [studio]: "yes", [other]: "yes" },
    ]);
  });

  it("asks everyone again, so an older yes doesn't count", async () => {
    const studio = await maker(),
      [second, third] = [await person(), await person()],
      id = await asked(studio, { [studio]: 50, [second]: 30, [third]: 20 });
    await says(id, second, "yes");
    await says(id, third, "no");
    const later = new TestClock("2027-03-18T05:00:00Z");
    expect(await says(id, studio, "again", later)).toBe("open");
    expect(await answers(id)).toEqual({ [studio]: "yes", [second]: null, [third]: null });
    expect(await says(id, third, "yes", later)).toBe("open");
    expect(await says(id, second, "yes", later)).toBe("agreed");
  });

  it("can be asked anew once it was taken back", async () => {
    const studio = await maker(),
      other = await person(),
      id = await asked(studio, { [studio]: 60, [other]: 40 });
    expect([await says(id, studio, "take_back"), await says(id, studio, "take_back")]).toEqual([
      "taken_back",
      "taken_back",
    ]);
    // Someone who doesn't answer is asked once a day, however often the ask is taken back.
    const anew = { [studio]: 70, [other]: 30 },
      last = new TestClock("2027-03-11T05:59:59Z"),
      next = new TestClock("2027-03-11T06:00:00Z");
    expect(await ask(studio, anew, last)).toEqual({ problem: "today", names: ["Page of " + other] } as never);
    const second = await asked(studio, anew, next);
    // A change to the ask that still waits for them is no second ask, and someone who answered can be asked again.
    const third = await asked(studio, { [studio]: 80, [other]: 20 }, next, second);
    await db.sharePart.update({
      where: { askId_userId: { askId: third, userId: other } },
      data: { answer: "yes", answeredAt: at },
    });
    await says(third, studio, "take_back", next);
    expect(await ask(studio, anew, next)).toEqual({ asked: expect.any(String) });
  });

  it("asks someone who shares already once a day too, when they don't answer", async () => {
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 }, new TestClock("2027-02-10T12:00:00Z"));
    await says(await asked(studio, { [studio]: 70, [other]: 30 }), studio, "take_back");
    expect(await ask(studio, { [studio]: 80, [other]: 20 })).toMatchObject({ problem: "today" });
    expect(await ask(studio, { [studio]: 80, [other]: 20 }, new TestClock("2027-03-11T06:00:00Z"))).toEqual({
      asked: expect.any(String),
    });
  });

  it("ends an ask at `Ask again` once someone new in it couldn't be asked any more, and says no more than after a block", async () => {
    const hold = (userId: string) =>
      db.accountHold.create({ data: { userId, kind: "for_good", reason: "scam", fromAt: at, madeById: "staff" } });
    const changes: [string, (who: string, studio: string) => Promise<unknown>][] = [
      ["their page is down", who => db.makerPage.update({ where: { userId: who }, data: { listed: false } })],
      ["they are on hold", hold],
      ["they are under 18 and no friend any more", who => db.makerFollow.deleteMany({ where: { followerId: who } })],
    ];
    for (const [what, change] of changes) {
      const studio = await maker(),
        who = await person({ adultOn: what.includes("18") ? new Date("2030-01-01") : undefined });
      await friends(studio, who);
      const id = await asked(studio, { [studio]: 60, [who]: 40 });
      expect(await says(id, studio, "again"), what).toBe("open");
      await change(who, studio);
      expect([await says(id, studio, "again"), (await db.shareAsk.findUnique({ where: { id } }))?.state], what).toEqual(
        ["over", "taken_back"],
      );
    }
    // Someone who shares already can be asked whatever has changed.
    const studio = await maker(),
      who = await person();
    await agreed(studio, { [studio]: 60, [who]: 40 });
    const id = await asked(studio, { [studio]: 70, [who]: 30 });
    await db.makerPage.update({ where: { userId: who }, data: { listed: false } });
    await hold(who);
    expect(await says(id, studio, "again")).toBe("open");
  });

  it("ends an open ask once either of the two blocks the other, and not when two others in it do", async () => {
    const state = async (id: string) => (await db.shareAsk.findUnique({ where: { id } }))?.state;
    const stop = async (userId: string, otherId: string) => {
      await block(userId, otherId);
      await asRequest(db, () => endBlockedAsks(userId, otherId, noon()));
    };
    for (const makers of [true, false]) {
      const studio = await maker(),
        [other, third] = [await person(), await person()],
        id = await asked(studio, { [studio]: 50, [other]: 30, [third]: 20 });
      await stop(other, third);
      expect(await state(id)).toBe("open");
      await stop(makers ? studio : other, makers ? other : studio);
      expect([await state(id), await says(id, third, "yes")]).toEqual(["taken_back", "missing"]);
    }
    // The two share the studio's money already, and have to be able to change that.
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 });
    const id = await asked(studio, { [studio]: 70, [other]: 30 });
    await stop(other, studio);
    expect([await state(id), await says(id, other, "yes")]).toEqual(["open", "agreed"]);
  });

  it("ends an ask with a block in it at the next yes or `Ask again`, when nothing else has", async () => {
    for (const again of [true, false]) {
      const studio = await maker(),
        other = await person(),
        id = await asked(studio, { [studio]: 60, [other]: 40 });
      await block(other, studio);
      expect(await (again ? says(id, studio, "again") : says(id, other, "yes"))).toBe("over");
      expect([await db.shareAsk.findUnique({ where: { id } }), await versions(studio)]).toMatchObject([
        { state: "taken_back" },
        [],
      ]);
    }
  });

  it("can't finish while someone in it closes their account, and can once they stay", async () => {
    const studio = await maker(),
      [other, third] = [await person(), await person()],
      id = await asked(studio, { [studio]: 50, [other]: 30, [third]: 20 });
    const stuck = async () => [
      (await asRequest(db, () => shareAskFor(id, third, noon())))?.stuck,
      (await asRequest(db, () => studioShares(studio, studio, noon())))?.ask?.stuck,
    ];
    await says(id, other, "yes");
    expect(await stuck()).toEqual([false, false]);
    await db.user.update({ where: { id: other }, data: { status: "pending_deletion" } });
    expect([await stuck(), await says(id, third, "yes"), await says(id, studio, "again")]).toEqual([
      [true, true],
      "stuck",
      "stuck",
    ]);
    expect(await versions(studio)).toEqual([]);
    await db.user.update({ where: { id: other }, data: { status: "active" } });
    expect(await says(id, third, "yes")).toBe("agreed");
  });

  it("keeps who was asked only while it counts after a take-back, and who agreed for good", async () => {
    const studio = await maker(),
      [other, third] = [await person(), await person()],
      old = await agreed(studio, { [studio]: 60, [other]: 40 }),
      id = await asked(studio, { [studio]: 50, [other]: 30, [third]: 20 });
    await says(id, third, "no");
    await says(id, studio, "take_back");
    const forget = (clock: TestClock) => asRequest(db, () => forgetAsks(clock));
    // The day of the ask counts who was asked, and the 7 days after a no count that no.
    await forget(new TestClock("2027-03-11T05:59:59Z"));
    expect(await answers(id)).toEqual({ [studio]: "yes", [other]: null, [third]: "no" });
    await forget(new TestClock("2027-03-11T06:00:00Z"));
    expect(await answers(id)).toEqual({ [third]: "no" });
    await forget(new TestClock("2027-03-18T04:59:59Z"));
    expect(await answers(id)).toEqual({ [third]: "no" });
    // Nobody can look at them meanwhile, not even whoever asked.
    expect((await asRequest(db, () => shareAskFor(id, studio, noon())))?.people).toEqual([]);
    await forget(new TestClock("2027-03-18T05:00:00Z"));
    expect([await answers(id), await answers(old)]).toEqual([{}, { [studio]: "yes", [other]: "yes" }]);
  });

  it("is for those it names, and only the asker asks again or takes it back, and never says no", async () => {
    const studio = await maker(),
      [other, stranger] = [await person(), await person()],
      id = await asked(studio, { [studio]: 60, [other]: 40 });
    for (const reply of ["again", "take_back"] as const) expect(await says(id, other, reply)).toBe("missing");
    expect(await says(id, studio, "no")).toBe("missing");
    await sql.query("BEGIN");
    try {
      await sql.query(row(id));
      // A stranger doesn't wait for the row.
      for (const reply of ["yes", "no", "again", "take_back"] as const)
        expect(await says(id, stranger, reply)).toBe("missing");
    } finally {
      await sql.query("COMMIT");
    }
    expect(await says("no-such-ask", other, "yes")).toBe("missing");
    expect(await answers(id)).toEqual({ [studio]: "yes", [other]: null });
  });
});

describe("someone who left", () => {
  it("shares until the end of the month of their last day, and then their part is the maker's", async () => {
    const studio = await maker(),
      other = await person();
    await agreed(studio, { [studio]: 60, [other]: 40 });
    await db.moneyLeaving.create({ data: { userId: other, lastDay: new Date("2027-05-31"), at } });
    expect([await shares(studio, "2027-05"), await shares(studio, "2027-06")]).toEqual([
      { [studio]: 60, [other]: 40 },
      { [studio]: 100 },
    ]);
  });

  it("goes by the day they were purged when nothing was owed, in Chicago", async () => {
    const studio = await maker(),
      other = await person(),
      purgedAt = new Date("2027-06-01T04:00:00Z");
    await agreed(studio, { [studio]: 60, [other]: 40 });
    await db.deletionRequest.create({
      data: { userId: other, requestedAt: new Date(+purgedAt - 14 * 864e5), purgeAfter: purgedAt, purgedAt },
    });
    await db.user.update({ where: { id: other }, data: { status: "deleted" } });
    expect([await shares(studio, "2027-05"), await shares(studio, "2027-06")]).toEqual([
      { [studio]: 60, [other]: 40 },
      { [studio]: 100 },
    ]);
    // Nobody has to ask them any more.
    const next = await person(),
      id = await asked(studio, { [studio]: 80, [next]: 20 }, new TestClock("2027-06-10T12:00:00Z"));
    expect(await answers(id)).toEqual({ [studio]: "yes", [next]: null });
  });
});

describe("what each person sees", () => {
  const see = (id: string, who: string, clock = noon()) => asRequest(db, () => shareAskFor(id, who, clock));

  it("shows an ask to those in it, and a no only to the asker", async () => {
    const studio = await maker(),
      [second, third, stranger] = [await person(), await person(), await person()];
    const id = await asked(studio, { [studio]: 50, [second]: 30, [third]: 20 });
    await says(id, third, "no");
    const heardBy = async (who: string) => (await see(id, who))!.people.map(({ says: said }) => said);
    expect(await see(id, studio)).toEqual({
      id,
      state: "open",
      asker: "Page of " + studio,
      handle: studio,
      yours: true,
      adult: true,
      seen: { out: false, friends: false },
      stuck: false,
      again: "2027-03-18",
      replaced: false,
      from: toMonth("2027-04"),
      people: [
        { name: "Page of " + studio, you: true, asker: true, had: 100, percent: 50, says: "yes" },
        { name: "Page of " + second, you: false, asker: false, had: 0, percent: 30, says: "waiting" },
        { name: "Page of " + third, you: false, asker: false, had: 0, percent: 20, says: "no" },
      ],
    });
    expect([await heardBy(second), await heardBy(third)]).toEqual([
      ["yes", "waiting", "waiting"],
      ["yes", "waiting", "no"],
    ]);
    // Nor does the day the asker has to wait for tell the others that there was a no.
    expect((await see(id, second))?.again).toBeNull();
    expect([await see(id, stranger), await see("no-such-ask", studio)]).toEqual([null, null]);
    await says(id, studio, "take_back");
    expect([(await see(id, studio))?.state, await see(id, second)]).toEqual(["taken_back", null]);
  });

  it("says who will see their share, and whether by name", async () => {
    const studio = await maker({ out: true }),
      [adult, teen] = [await person(), await person({ adultOn: new Date("2030-01-01") })];
    await friends(studio, teen);
    const id = await asked(studio, { [studio]: 50, [adult]: 30, [teen]: 20 });
    expect([await see(id, adult), await see(id, teen)]).toMatchObject([
      { adult: true, seen: { out: true, friends: false } },
      { adult: false, seen: { out: true, friends: false } },
    ]);
    await db.user.update({ where: { id: studio }, data: { adultOn: new Date("2030-01-01") } });
    expect(await see(id, adult)).toMatchObject({ adult: true, seen: { out: true, friends: true } });
  });

  it("still shows what an agreed ask changed, months later", async () => {
    const studio = await maker(),
      other = await person(),
      later = new TestClock("2027-09-10T12:00:00Z");
    const first = await agreed(studio, { [studio]: 60, [other]: 40 }),
      second = await agreed(studio, { [studio]: 90, [other]: 10 }, new TestClock("2027-05-10T12:00:00Z"));
    for (const [id, from, changes] of [
      [
        first,
        "2027-04",
        [
          [100, 60],
          [0, 40],
        ],
      ],
      [
        second,
        "2027-06",
        [
          [60, 90],
          [40, 10],
        ],
      ],
    ] as const) {
      const seen = await see(id, other, later);
      expect({ from: seen?.from, changes: seen?.people.map(({ had, percent }) => [had, percent]) } as unknown).toEqual({
        from,
        changes,
      });
    }
  });

  it("says that newer shares took the place of an ask, once they count and not before", async () => {
    const studio = await maker(),
      other = await person(),
      april = new TestClock("2027-04-10T12:00:00Z");
    const first = await agreed(studio, { [studio]: 60, [other]: 40 }),
      replaced = async (id: string, clock = noon()) => (await see(id, other, clock))?.replaced;
    expect(await replaced(first)).toBe(false);
    // Agreed in the same month, so the first ones never counted.
    const second = await agreed(studio, { [studio]: 70, [other]: 30 }, new TestClock("2027-03-11T12:00:00Z"));
    expect([await replaced(first), await replaced(second)]).toEqual([true, false]);
    // Agreed in April for May, so until May the second ones count.
    const third = await agreed(studio, { [studio]: 80, [other]: 20 }, april),
      may = new TestClock("2027-05-01T12:00:00Z");
    expect([await replaced(second, april), await replaced(second, may), await replaced(third, may)]).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("tells two people with one name apart by their address, and nobody else", async () => {
    const studio = await maker({ out: true }),
      [one, two] = [await person(), await person()];
    await db.makerPage.update({ where: { userId: one }, data: { name: "Sam" } });
    await db.makerPage.update({ where: { userId: two }, data: { name: "sam" } });
    const id = await asked(studio, { [studio]: 50, [one]: 30, [two]: 20 }),
      names = ["Page of " + studio, "Sam · @" + one, "sam · @" + two];
    expect((await see(id, two))?.people.map(({ name }) => name)).toEqual(names);
    const waits = (await asRequest(db, () => studioShares(studio, studio, noon())))?.ask?.waitsFor;
    expect(waits).toEqual(names.slice(1));
    for (const who of [one, two]) await says(id, who, "yes");
    const open = async (who: string | null) =>
      (await asRequest(db, () => publicSplit(studio, who, new TestClock("2027-04-10T12:00:00Z"))))?.shares.map(
        ({ name }) => name,
      );
    expect(await open(null)).toEqual(names);
    // One whose name isn't shown can't be found out from the other's.
    await db.makerPage.update({ where: { userId: two }, data: { listed: false } });
    expect(await open(null)).toEqual(["Page of " + studio, "Sam", null]);
  });

  it("shows a studio's shares now and next to those in them alone", async () => {
    const studio = await maker(),
      [other, third, stranger] = [await person(), await person(), await person()];
    const see = (who: string, clock = noon()) => asRequest(db, () => studioShares(studio, who, clock));
    await agreed(studio, { [studio]: 60, [other]: 40 });
    const april = new TestClock("2027-04-10T12:00:00Z");
    expect(await see(other)).toEqual({
      ask: null,
      ended: false,
      from: toMonth("2027-04"),
      people: [
        { name: "Page of " + studio, you: false, percent: 100, next: 60, asked: null },
        { name: "Page of " + other, you: true, percent: 0, next: 40, asked: null },
      ],
    });
    const id = await asked(studio, { [studio]: 50, [other]: 30, [third]: 20 }, april);
    expect(await see(studio, april)).toMatchObject({
      people: [
        { percent: 60, next: 60, asked: 50 },
        { percent: 40, next: 40, asked: 30 },
        { name: "Page of " + third, percent: 0, next: 0, asked: 20 },
      ],
      from: null,
      ask: { id, waitsFor: ["Page of " + other, "Page of " + third] },
    });
    // Someone who is only asked gets the ask and not the studio's shares.
    expect([await see(third, april), await see(stranger, april)]).toEqual([null, null]);
  });

  it("finds what someone shares, and the asks that name them", async () => {
    const [studio, asking] = [await maker(), await maker()],
      other = await person(),
      clock = noon();
    const shared = (at = clock) => asRequest(db, () => sharedWith(other, at));
    expect(await shared()).toEqual({ studios: [], asks: [] });
    const id = await asked(asking, { [asking]: 60, [other]: 40 });
    await agreed(studio, { [studio]: 60, [other]: 40 });
    expect(await shared()).toEqual({
      studios: [studio],
      asks: [{ id, asker: "Page of " + asking, handle: asking, answer: null }],
    });
    await says(id, asking, "take_back");
    await agreed(studio, { [studio]: 100 }, new TestClock("2027-04-10T12:00:00Z"));
    expect(await shared(new TestClock("2027-04-20T12:00:00Z"))).toEqual({ studios: [studio], asks: [] });
    expect(await shared(new TestClock("2027-05-01T12:00:00Z"))).toEqual({ studios: [], asks: [] });
    // A block hides an ask that nothing has ended yet, and none about money the two share.
    const blocker = await maker(),
      tomorrow = new TestClock("2027-03-11T12:00:00Z");
    await asked(blocker, { [blocker]: 60, [other]: 40 });
    await agreed(asking, { [asking]: 60, [other]: 40 }, tomorrow);
    const change = await asked(asking, { [asking]: 70, [other]: 30 }, tomorrow);
    for (const who of [blocker, asking]) await block(other, who);
    expect((await shared()).asks.map(one => one.id)).toEqual([change]);
    // Their own studio is no one else's.
    expect(await asRequest(db, () => sharedWith(asking, clock))).toEqual({ studios: [], asks: [] });
  });

  it("shows anyone the percents, and the name of nobody who is under 18, blocked or off their page", async () => {
    const studio = await maker({ out: true }),
      [adult, teen, hidden, reader] = [
        await person(),
        await person({ adultOn: new Date("2030-01-01") }),
        await person(),
        await person(),
      ];
    await friends(studio, teen);
    await agreed(studio, { [studio]: 40, [adult]: 30, [teen]: 20, [hidden]: 10 });
    await db.makerPage.update({ where: { userId: hidden }, data: { listed: false } });
    const see = (who: string | null, of = studio) =>
      asRequest(db, () => publicSplit(of, who, new TestClock("2027-04-10T12:00:00Z")));
    const split = (name: string | null) => ({
      studio: "Page of " + studio,
      friends: false,
      shares: [
        { name: "Page of " + studio, percent: 40 },
        { name, percent: 30 },
        { name: null, percent: 20 },
        { name: null, percent: 10 },
      ],
    });
    expect([await see(null), await see(reader)]).toEqual([split("Page of " + adult), split("Page of " + adult)]);
    await block(reader, adult);
    expect(await see(reader)).toEqual(split(null));
    await db.personLimit.deleteMany({ where: { userId: reader } });
    await block(adult, reader);
    expect([await see(reader), await see(null)]).toEqual([split(null), split("Page of " + adult)]);
    expect(await see(null, await maker())).toBeNull();
  });

  it("keeps a name off the page after an 18th birthday, until that person says yes to it", async () => {
    const studio = await maker({ out: true }),
      teen = await person({ adultOn: new Date("2027-04-01") }),
      april = new TestClock("2027-04-10T12:00:00Z"),
      may = new TestClock("2027-05-10T12:00:00Z");
    await friends(studio, teen);
    const first = await agreed(studio, { [studio]: 60, [teen]: 40 });
    const name = async (clock: TestClock) =>
      (await asRequest(db, () => publicSplit(studio, null, clock)))?.shares[1]?.name;
    expect([await name(april), (await see(first, teen, april))?.adult]).toEqual([null, false]);
    const second = await asked(studio, { [studio]: 70, [teen]: 30 }, april);
    expect((await see(second, teen, april))?.adult).toBe(true);
    expect(await name(april)).toBeNull();
    await says(second, teen, "yes", april);
    expect([await name(may), (await see(second, teen, may))?.adult]).toEqual(["Page of " + teen, true]);
  });
});

it("lets someone press 20 times an hour", async () => {
  const who = await person(),
    clock = noon(),
    press = () => asRequest(db, async () => (await takeShareChange(who, clock)).allowed);
  for (let n = 0; n < 20; n++) expect(await press()).toBe(true);
  expect(await press()).toBe(false);
  clock.advance({ hours: 1 });
  expect(await press()).toBe(true);
});
