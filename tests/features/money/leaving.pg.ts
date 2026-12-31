import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import {
  purgeDueAccounts,
  purgePreviewAccounts,
  requestDeletion,
  restoreOnSignIn,
  type LeaverMoney,
} from "../../../src/features/accounts/deletion.ts";
import { finishDeletion } from "../../../src/features/accounts/repository.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { LastPay } from "../../../src/features/money/last-pay.ts";
import { answerPool } from "../../../src/features/money/store/creator-pool.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { lastPayOf, leavers } from "../../../src/features/money/store/leaving.ts";
import { inLedger, lockLedger, postEntry } from "../../../src/features/money/store/ledger.ts";
import { payeesOf, setAside } from "../../../src/features/money/store/payday.ts";
import { forgetAsks } from "../../../src/features/money/store/shares.ts";
import type { PayoutState } from "../../../src/lib/server/generated/prisma/client.ts";
import { load as held } from "../../../src/routes/held/+page.server.ts";
import { load as locked } from "../../../src/routes/locked/+page.server.ts";
import { POST as purgeJob } from "../../../src/routes/jobs/purge-accounts/+server.ts";
import { load as settings } from "../../../src/routes/settings/+page.server.ts";
import { load as section } from "../../../src/routes/settings/[section]/+page.server.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Everyone asks to leave on 5 March 2027, and the job first sees them on 20 March. So 20 March is the last day of whoever has to wait,
// and the 80 days are over on 8 June.

const ASKED = "2027-03-05T12:00:00Z",
  DAY = 864e5,
  SECRET = "test-secret-that-is-long-enough",
  at = new Date(ASKED);
/** Notes what it is asked to delete, and can fail once. */
class Files extends MemoryFileStore {
  readonly asked: string[] = [];
  fails = false;
  override delete(key: string) {
    if (this.fails) {
      this.fails = false;
      return Promise.reject(new Error("the bucket is down"));
    }
    this.asked.push(key);
    return super.delete(key);
  }
  override deleteAll(prefix: string) {
    this.asked.push(prefix);
    return super.deleteAll(prefix);
  }
}

let database: TestDatabase,
  db: TestDatabase["prisma"],
  books: ReturnType<typeof booksIn>,
  files: Files,
  clock: TestClock,
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "User", "LedgerPeriod", "PayRun");
  files = new Files();
  clock = new TestClock(ASKED);
});

/** A maker with a photo and a game that sells an extra. The bank, the ID check and the tax form are all good. Their id, name and handle share no word. */
async function maker(id = "maker" + ++made) {
  const n = String(++made).padStart(4, "0"),
    photo = `photos/${n.padStart(16, "0")}.png`,
    phoneNumber = "+1312555" + n;
  const name = "Fern " + n,
    handle = "bramble" + n,
    token = "bank-token-" + n;
  await books.person(id);
  await db.user.update({ where: { id }, data: { name, adultOn: new Date("2010-01-01"), phoneNumber } });
  await db.makerPage.create({ data: { userId: id, name, handle, photoKey: photo } });
  await files.put(photo, new Uint8Array([1]));
  await db.payoutWay.create({ data: { id: "way-" + id, userId: id, kind: "bank", token, last4: "4417", addedAt: at } });
  await db.payoutPerson.create({ data: { userId: id, check: "passed", tax: "done" } });
  return { id, name, handle, token, photo, phoneNumber, game: await books.game(id) };
}
type Maker = Awaited<ReturnType<typeof maker>>;

/** Their bank said no, so they can't be paid. The way itself stays: only the purge deletes one. */
const refuse = ({ id }: { id: string }) => db.payoutWay.updateMany({ where: { userId: id }, data: { refusedAt: at } });

const purge = (money: LeaverMoney = leavers(true, clock, db)) =>
  purgeDueAccounts({ prisma: db, clock, files, secret: SECRET, money });
async function due({ id }: { id: string }) {
  await requestDeletion({ prisma: db, clock }, id);
  clock.advance(15 * DAY);
}
/** What they are owed, in a month that is over. Below zero takes it off again, as a payout does. */
async function owe({ id }: { id: string }, cents: number) {
  await db.ledgerPeriod.createMany({ data: { period: "2027-02" }, skipDuplicates: true });
  await asRequest(db, () =>
    inLedger(tx =>
      postEntry(tx, {
        key: `release:2027-02:owed${++made}`,
        period: toMonth("2027-02"),
        kind: "release",
        lines: [
          [`maker:${id}:payable`, BigInt(-cents)],
          ["platform:costs", BigInt(cents)],
        ],
      }),
    ),
  );
}
async function final(period: string) {
  await books.close(period);
  await db.ledgerPeriod.update({ where: { period }, data: { state: "final" } });
}
const lastDays = async () =>
  (await db.moneyLeaving.findMany()).map(({ userId, lastDay }) => [userId, lastDay.toISOString().slice(0, 10)]);
/** Whether all of theirs is still there: the account and its name, their photo, and how they are paid. */
async function whole({ id, photo }: Maker) {
  const { status, name } = await db.user.findUniqueOrThrow({ where: { id } });
  return [status, name, (await files.head(photo)) !== null, await db.makerPage.count({ where: { userId: id } })];
}
const kept = ({ name }: Maker) => ["pending_deletion", name, true, 1],
  GONE = ["deleted", "Deleted", false, 0];

/** Asks about a line of a studio's statement. */
async function question(userId: string, studioUserId: string, says: string) {
  await db.ledgerPeriod.createMany({ data: { period: "2027-02" }, skipDuplicates: true });
  const of = { makerUserId: studioUserId, period: "2027-02" };
  const { id: statementId } =
    (await db.statement.findFirst({ where: of })) ??
    (await db.statement.create({ data: { ...of, document: {}, totalsHash: "h" } }));
  await db.statementQuestion.create({ data: { statementId, lineKey: "fans", userId, says, askedAt: at } });
}

/** One payout, on a list of its own, or on a list that is there already: a month has one list at a time. */
async function payout({ id: userId }: { id: string }, state: PayoutState, listId?: string) {
  const asked = state === "ready" || state === "left_out";
  const run = listId
    ? { id: listId }
    : await db.payRun.create({
        data: {
          kind: "makers",
          period: "2027-02",
          state: "approved",
          askId: "ask",
          count: 1,
          totalCents: 4200n,
          listHash: "h",
          startsOn: new Date("2027-03-15"),
          createdById: "staff",
          createdAt: at,
        },
      });
  return db.payout.create({
    data: {
      runId: run.id,
      userId,
      wayId: "way-" + userId,
      cents: 4200,
      sentCents: asked ? null : 4200,
      state,
      providerId: asked || state === "sending" ? null : "sent-" + userId,
      createdAt: at,
    },
  });
}
/** An ask to share a studio's money. One that everyone agreed to has its split, from March. */
async function shares(
  studioUserId: string,
  percents: Record<string, number>,
  state: "open" | "agreed" = "agreed",
  fromPeriod = "2027-03",
) {
  const each = Object.entries(percents).map(([userId, percent]) => ({ userId, percent }));
  const ask = await db.shareAsk.create({
    data: { studioUserId, state, askedAt: at, endedAt: state === "open" ? null : at, parts: { create: each } },
  });
  if (state === "agreed")
    await db.splitVersion.create({ data: { studioUserId, fromPeriod, askId: ask.id, at, shares: { create: each } } });
  return ask.id;
}
const askOf = async (id: string) => {
  const { state, endedAt, parts } = await db.shareAsk.findUniqueOrThrow({ where: { id }, include: { parts: true } });
  return [state, endedAt !== null, parts.length];
};
async function plays(gameId: string, day: string, paid = true) {
  const userId = await books.person();
  if (paid) await books.charge(day + "T12:00:00Z", { userId });
  await db.playDay.create({ data: { day: new Date(day), userId, gameId, seconds: 600 } });
}
const pays = async (gameId: string) =>
  db.extraCheckout.create({
    data: {
      userId: await books.person(),
      extraId: gameId,
      extraVersion: 1,
      priceCents: 499,
      provider: "fake",
      providerSessionId: "s" + ++made,
      state: "paying",
      openedAt: at,
    },
  });

const post = () => asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date(clock.epochMs()))));

async function everything() {
  const tables = await db.$queryRaw<
      { name: string }[]
    >`SELECT tablename::text AS name FROM pg_tables WHERE schemaname = 'public' ORDER BY 1`,
    rows: string[] = [];
  for (const { name } of tables)
    for (const { row } of await db.$queryRawUnsafe<{ row: string }[]>(
      `SELECT to_jsonb(t)::text AS row FROM "${name}" t`,
    ))
      rows.push(name + " " + row);
  return rows.sort();
}
/** Until this many wait for a lock. */
async function waiting(count: number) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= count) return;
    if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
  }
}

describe("someone who is owed money", () => {
  it("stays closed and whole until it is paid, sells nothing meanwhile, and then goes", async () => {
    const one = await maker();
    await db.extraDraft.create({
      data: {
        gameId: one.game,
        code: "cape",
        kind: "keep",
        name: "Cape",
        says: "A cape.",
        priceCents: 299,
        state: "waiting",
        version: 1,
        sentAt: at,
      },
    });
    const other = await maker(),
      askId = await shares(other.id, { [other.id]: 60, [one.id]: 40 }, "open");
    await owe(one, 4200);
    await question(one.id, one.id, "Where did my hats go?");
    await due(one);
    for (let day = 0; day < 2; day++) {
      expect(await purge()).toBe(0);
      expect(await whole(one)).toEqual(kept(one));
      expect(await lastDays()).toEqual([[one.id, "2027-03-20"]]);
      clock.advance(DAY);
    }
    expect(await db.gameExtra.findUnique({ where: { id: one.game } })).toMatchObject({
      offAt: new Date("2027-03-20T12:00:00Z"),
    });
    expect(await db.extraDraft.findFirst()).toMatchObject({ state: "draft" });
    expect(await askOf(askId)).toEqual(["taken_back", true, 1]);
    expect(await restoreOnSignIn(db, new TestClock("2027-03-05T12:00:01Z"), one.id)).toBe(false);

    await owe(one, -4200);
    expect(await purge()).toBe(1);
    expect(await whole(one)).toEqual(GONE);
    expect([
      await db.payoutWay.count({ where: { userId: one.id } }),
      await db.payoutPerson.count({ where: { userId: one.id } }),
    ]).toEqual([0, 0]);
    expect(await lastDays()).toEqual([[one.id, "2027-03-20"]]);
    const left = (await everything()).join("\n");
    for (const detail of [
      one.phoneNumber,
      one.photo,
      one.id + "@test.ruken.invalid",
      one.name,
      one.handle,
      one.token,
      "Where did my hats go?",
    ])
      expect(left).not.toContain(detail);
    // The same words are there for the maker who stays, so the search can find them.
    for (const detail of [other.name, other.handle, other.token]) expect(left).toContain(detail);
  }, 60_000);

  it("goes whole once the answer is yes, also when a sale lands before the purge asks again", async () => {
    const one = await maker();
    await due(one);
    const money = leavers(true, clock, db),
      sells = async (userId: string) => {
        const goes = await money.mayGo(userId);
        await books.sale(one.game, one.id, "2027-03-20T12:00:00Z");
        return goes;
      };
    expect(await purge({ ...money, mayGo: sells })).toBe(1);
    expect([await whole(one), await lastDays(), await db.extraPurchase.count()]).toEqual([GONE, [], 1]);
  }, 60_000);

  it("goes the next day when a file failed, also when a sale landed in between", async () => {
    const one = await maker(),
      other = await maker();
    await shares(other.id, { [other.id]: 60, [one.id]: 40 });
    await due(one);
    files.fails = true;
    await expect(purge()).rejects.toThrow("1 account(s) could not be deleted; 0 were.");
    // Their money is closed already, and the rest waits for the file.
    expect([
      await whole(one),
      await db.payoutWay.count({ where: { userId: one.id } }),
      await db.payoutPerson.count({ where: { userId: one.id } }),
    ]).toEqual([kept(one), 0, 0]);
    await books.sale(other.game, other.id, "2027-03-20T13:00:00Z");
    clock.advance(DAY);
    expect(await purge()).toBe(1);
    expect([await whole(one), await lastDays()]).toEqual([GONE, []]);
  }, 60_000);

  it.each<[string, (one: Maker) => Promise<unknown>]>([
    ["they saved no way", ({ id }) => db.payoutWay.deleteMany({ where: { userId: id } })],
    ["their bank said no", ({ id }) => db.payoutWay.updateMany({ where: { userId: id }, data: { refusedAt: at } })],
    [
      "they never said a wallet is theirs",
      ({ id }) => db.payoutWay.updateMany({ where: { userId: id }, data: { confirmAskedAt: at } }),
    ],
    ["their ID check failed", ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { check: "failed" } })],
    ["they never had an ID check", ({ id }) => db.payoutPerson.deleteMany({ where: { userId: id } })],
    ["their tax form isn't done", ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { tax: "none" } })],
    // The last payday inside their 80 days is 17 May.
    [
      "they turn 18 the day after the last payday",
      ({ id }) => db.user.update({ where: { id }, data: { adultOn: new Date("2027-05-18") } }),
    ],
    [
      "their suspension ends during the last payday",
      ({ id }) =>
        db.accountHold.create({
          data: {
            userId: id,
            kind: "days",
            until: new Date("2027-05-17T12:00:00Z"),
            reason: "scam",
            fromAt: at,
            madeById: "staff",
          },
        }),
    ],
    [
      "their account is closed for good",
      ({ id }) =>
        db.accountHold.create({
          data: { userId: id, kind: "for_good", reason: "scam", fromAt: at, madeById: "staff" },
        }),
    ],
  ])(
    "goes at once when %s, and the money stays owed",
    async (_, but) => {
      const one = await maker();
      await owe(one, 4200);
      await but(one);
      await due(one);
      expect(await purge()).toBe(1);
      expect(await whole(one)).toEqual(GONE);
      expect([await db.payoutWay.count(), await db.payoutPerson.count(), await lastDays()]).toEqual([0, 0, []]);
      expect((await books.accounts())[`maker:${one.id}:payable`]).toBe(-4200);
    },
    60_000,
  );

  it.each<[string, (one: Maker) => Promise<unknown>]>([
    ["they turn 18", ({ id }) => db.user.update({ where: { id }, data: { adultOn: new Date("2027-05-17") } })],
    [
      "their suspension ends",
      ({ id }) =>
        db.accountHold.create({
          data: {
            userId: id,
            kind: "days",
            until: new Date("2027-05-16T12:00:00Z"),
            reason: "scam",
            fromAt: at,
            madeById: "staff",
          },
        }),
    ],
  ])(
    "waits when %s before the last payday, and for 80 days at most",
    async (_, but) => {
      const one = await maker();
      await owe(one, 4200);
      await but(one);
      await due(one);
      expect(await purge()).toBe(0);
      expect([await whole(one), await lastDays()]).toEqual([kept(one), [[one.id, "2027-03-20"]]]);
      clock.advance(80 * DAY);
      expect(await purge()).toBe(1);
      expect(await whole(one)).toEqual(GONE);
    },
    60_000,
  );

  it("waits while their ID check still runs, and for money that is held", async () => {
    const checked = await maker(),
      held = await maker();
    await owe(checked, 4200);
    await db.payoutPerson.update({ where: { userId: checked.id }, data: { check: "waiting" } });
    const hold = await db.moneyHold.create({
      data: {
        studioUserId: held.id,
        period: "2027-02",
        cents: 900,
        says: "We are looking.",
        byId: "staff",
        at,
        parts: { create: { userId: held.id, cents: 900 } },
      },
    });
    await requestDeletion({ prisma: db, clock }, held.id);
    await due(checked);
    expect(await purge()).toBe(0);
    await db.moneyHold.update({ where: { id: hold.id }, data: { state: "fake", endedAt: at } });
    expect(await purge()).toBe(1);
    expect([await whole(checked), await whole(held)]).toEqual([kept(checked), GONE]);
  }, 60_000);
});

describe("someone with money still to come", () => {
  it.each<[string, (one: Maker) => Promise<unknown>]>([
    ["a sale that isn't in the books yet", ({ id, game }) => books.sale(game, id, "2027-03-10T12:00:00Z")],
    [
      "a sale in a month that isn't final",
      async ({ id, game }) => {
        await books.sale(game, id, "2027-03-10T12:00:00Z");
        await post();
      },
    ],
    ["an extra someone is paying for", ({ game }) => pays(game)],
    ["play by a member who paid", ({ game }) => plays(game, "2027-03-10")],
    [
      "a fan they brought",
      async ({ id }) => {
        const userId = await books.person();
        await db.membershipStart.create({
          data: {
            checkoutIntentId: "intent_" + userId,
            provider: "fake",
            providerSubscriptionId: "sub_" + userId,
            userId,
            plan: "monthly",
            startedAt: at,
            broughtByUserId: id,
            arrivalPath: "/join",
            arrivedAt: at,
          },
        });
        await books.charge("2027-03-06T12:00:00Z", { userId });
      },
    ],
    [
      "a share of what another studio sold",
      async ({ id }) => {
        const other = await maker();
        await shares(other.id, { [other.id]: 60, [id]: 40 });
        await books.sale(other.game, other.id, "2027-03-10T12:00:00Z");
      },
    ],
  ])(
    "waits for %s, until that month is final",
    async (_, earn) => {
      const one = await maker();
      await earn(one);
      await due(one);
      expect(await purge()).toBe(0);
      expect([await whole(one), await lastDays()]).toEqual([kept(one), [[one.id, "2027-03-20"]]]);

      // What their games bring after their last day isn't theirs.
      await plays(one.game, "2027-04-02");
      await post();
      clock.advance(22 * DAY);
      expect(await purge()).toBe(0);
      await db.extraCheckout.updateMany({ where: { state: "paying" }, data: { state: "open" } });
      await final("2027-03");
      expect(await purge()).toBe(1);
      expect(await whole(one)).toEqual(GONE);
    },
    60_000,
  );

  it("doesn't wait for money that isn't theirs, or for play nobody paid for", async () => {
    const one = await maker(),
      other = await maker();
    await shares(other.id, { [other.id]: 60, [one.id]: 40 }, "agreed", "2027-02");
    await shares(other.id, { [other.id]: 100 });
    await books.sale(other.game, other.id, "2027-03-10T12:00:00Z");
    await plays(one.game, "2027-03-10", false);
    await due(one);
    expect(await purge()).toBe(1);
    expect([await whole(one), await lastDays()]).toEqual([GONE, []]);
  }, 60_000);
});

describe("a studio whose month isn't final", () => {
  const noWay = ({ id }: Maker) => db.payoutWay.deleteMany({ where: { userId: id } });
  const share = async ({ id }: Maker, own: number, from = "2027-03") => {
    const other = await books.person();
    await shares(id, own ? { [id]: own, [other]: 100 - own } : { [other]: 100 }, "agreed", from);
  };

  it.each<[string, (one: Maker) => Promise<unknown>]>([
    [
      "can't be paid and shares it",
      async one => {
        await noWay(one);
        await share(one, 60);
      },
    ],
    [
      "can't be paid, and members who paid played its games",
      async one => {
        await noWay(one);
        await plays(one.game, "2027-03-10");
      },
    ],
    ["can be paid, and gave all of it to someone else", one => share(one, 0)],
  ])(
    "keeps its maker who %s, until that month is final",
    async (_, but) => {
      const one = await maker();
      await but(one);
      await due(one);
      expect(await purge()).toBe(0);
      expect([await whole(one), await lastDays()]).toEqual([kept(one), [[one.id, "2027-03-20"]]]);
      clock.advance(22 * DAY);
      expect(await purge()).toBe(0);
      await final("2027-03");
      expect(await purge()).toBe(1);
      expect(await whole(one)).toEqual(GONE);
    },
    60_000,
  );

  it("keeps its maker for a month before their last one too", async () => {
    const one = await maker();
    await noWay(one);
    await plays(one.game, "2027-02-20");
    await due(one);
    expect(await purge()).toBe(0);
    await final("2027-02");
    expect(await purge()).toBe(1);
  }, 60_000);

  it("keeps its maker for 79 days and no longer, also when the month still isn't final", async () => {
    const one = await maker();
    await noWay(one);
    await share(one, 60);
    await due(one);
    expect(await purge()).toBe(0);
    clock.advance(79 * DAY);
    expect(await purge()).toBe(0);
    clock.advance(DAY);
    expect(await purge()).toBe(1);
    expect(await whole(one)).toEqual(GONE);
  }, 60_000);

  it.each<[string, (one: Maker) => Promise<unknown>]>([
    [
      "shared it only in months that are final",
      async one => {
        await share(one, 60, "2027-02");
        await shares(one.id, { [one.id]: 100 });
        await final("2027-02");
      },
    ],
    ["shares it only from the next month on", one => share(one, 60, "2027-04")],
    [
      "only has a part in another's",
      async ({ id }) => {
        const other = await maker();
        await shares(other.id, { [other.id]: 60, [id]: 40 });
      },
    ],
    ["had play nobody paid for", ({ game }) => plays(game, "2027-03-10", false)],
  ])(
    "lets its maker go at once who can't be paid and %s",
    async (_, but) => {
      const one = await maker();
      await noWay(one);
      await but(one);
      await due(one);
      expect(await purge()).toBe(1);
      expect([await whole(one), await lastDays()]).toEqual([GONE, []]);
    },
    60_000,
  );

  it("doesn't take a yes back for play that is added up after it, when a file failed", async () => {
    const one = await maker();
    await noWay(one);
    await due(one);
    files.fails = true;
    await expect(purge()).rejects.toThrow("1 account(s) could not be deleted; 0 were.");
    await plays(one.game, "2027-03-20");
    clock.advance(DAY);
    expect(await purge()).toBe(1);
    expect([await whole(one), await lastDays()]).toEqual([GONE, []]);
  }, 60_000);

  it("keeps nobody for it while money is off, when no month goes final", async () => {
    const one = await maker();
    await noWay(one);
    await share(one, 60);
    await db.moneyIn.create({ data: moneyIn(one) });
    await due(one);
    expect(await purge(leavers(false, clock, db))).toBe(1);
    expect(await whole(one)).toEqual(GONE);
  }, 60_000);
});

describe("payouts", () => {
  it.each([false, true])(
    "one that turns out to have been sent after the yes doesn't take it back. A file failed: %s",
    async fails => {
      const one = await maker(),
        { id } = await payout(one, "failed"),
        money = leavers(true, clock, db);
      const turns = async (userId: string) => {
        const goes = await money.mayGo(userId);
        await db.payout.update({ where: { id }, data: { state: "sent" } });
        return goes;
      };
      await due(one);
      files.fails = fails;
      if (fails) {
        await expect(purge({ ...money, mayGo: turns })).rejects.toThrow("1 account(s) could not be deleted; 0 were.");
        clock.advance(DAY);
        expect(await purge()).toBe(1);
      } else expect(await purge({ ...money, mayGo: turns })).toBe(1);
      expect([await whole(one), await lastDays(), (await db.payout.findUnique({ where: { id } }))?.state]).toEqual([
        GONE,
        [],
        "sent",
      ]);
    },
    60_000,
  );

  it.each<[PayoutState, boolean]>([
    ["sending", false],
    ["sent", false],
    ["paid", true],
    ["left_out", true],
    ["failed", true],
    ["returned", true],
  ])(
    "one that is %s: may its maker go, when their bank said no? %s",
    async (state, goes) => {
      const one = await maker();
      await refuse(one);
      const { id } = await payout(one, state);
      await due(one);
      expect(await purge()).toBe(goes ? 1 : 0);
      expect(await whole(one)).toEqual(goes ? GONE : kept(one));
      expect(await db.payout.findUnique({ where: { id } })).toMatchObject({ state, userId: one.id });
    },
    60_000,
  );

  it("waits 79 days and no longer: what was only listed is left out, and its list ends with nothing sent", async () => {
    const one = await maker();
    await owe(one, 4200);
    const { id, runId } = await payout(one, "ready");
    await due(one);
    expect(await purge()).toBe(0);
    clock.advance(79 * DAY);
    expect(await purge()).toBe(0);
    expect([await whole(one), (await db.payout.findUnique({ where: { id } }))?.state]).toEqual([kept(one), "ready"]);
    clock.advance(DAY);
    expect(await purge()).toBe(1);
    expect([await whole(one), await db.payoutWay.count()]).toEqual([GONE, 0]);
    expect(await db.payout.findUnique({ where: { id }, include: { run: true } })).toMatchObject({
      state: "left_out",
      reason: "gone",
      run: { id: runId, state: "stopped", why: "Nothing on it was sent" },
    });
    expect((await books.accounts())[`maker:${one.id}:payable`]).toBe(-4200);
  }, 60_000);

  it("ends a list that others on it were paid by, and marks the banks that were refused on it", async () => {
    const [one, paid, no] = [await maker(), await maker(), await maker()],
      { runId } = await payout(one, "ready");
    for (const [{ id: userId }, state, answer] of [
      [paid, "sent", "sent:first"],
      [no, "failed", "refused:bank"],
    ] as const)
      await db.payout.create({
        data: {
          runId,
          userId,
          wayId: "way-" + userId,
          cents: 100,
          sentCents: 100,
          state,
          createdAt: at,
          sendingAt: at,
          sentAt: state === "sent" ? at : null,
          providerId: state === "sent" ? "sent-" + userId : null,
          endedAt: state === "failed" ? new Date(+at + 2) : null,
          calls: {
            create: [
              { what: "send", answer: "asking", at },
              { what: "send", answer, at: new Date(+at + 1) },
            ],
          },
        },
      });
    await refuse(one);
    await due(one);
    expect(await purge()).toBe(1);
    expect(await db.payRun.findUnique({ where: { id: runId } })).toMatchObject({ state: "done", why: null });
    expect(
      Object.fromEntries((await db.payoutWay.findMany()).map(({ userId, refusedAt }) => [userId, refusedAt])),
    ).toEqual({ [paid.id]: null, [no.id]: new Date(+at + 2) });
  }, 60_000);

  it.each([
    [22, "its own way only"],
    [23, "none"],
  ] as const)(
    "has a payout still sending %s hours after the first try on day 80, and keeps %s",
    async (hours, keeps) => {
      const one = await maker();
      await db.payoutWay.create({
        data: { id: "newer", userId: one.id, kind: "bank", token: "fake-bank", last4: "1111", addedAt: at },
      });
      const { id } = await payout(one, "sending");
      await due(one);
      expect(await purge()).toBe(0);
      clock.advance(80 * DAY);
      await db.payoutCall.create({
        data: { payoutId: id, what: "send", answer: "asking", at: new Date(clock.epochMs() - hours * 3_600_000) },
      });
      expect(await purge()).toBe(1);
      expect((await db.payoutWay.findMany({ select: { id: true } })).map(({ id }) => id)).toEqual(
        keeps === "none" ? [] : ["way-" + one.id],
      );
    },
    60_000,
  );
});

const poolAsk = (studioUserId: string, other: string, askedAt = at) =>
  db.poolAsk.create({
    data: {
      studioUserId,
      askedAt,
      percent: 10,
      clips: 70,
      answers: { create: [{ userId: studioUserId, answer: "yes", answeredAt: askedAt }, { userId: other }] },
    },
  });

describe("leaving as a creator", () => {
  it.each([404, 503, 200])("keeps the purge job's %i response private", async status => {
    const root = {
      jobs: { secret: "expected" },
      auth: { production: false, secret: status === 503 ? "" : SECRET },
      files,
    };
    const request = new Request("https://example.test/jobs/purge-accounts", {
      method: "POST",
      headers: { authorization: status === 404 ? "Bearer wrong" : "Bearer expected" },
    });
    const response = await asRequest(db, async () => purgeJob({ request, locals: { root } } as never));
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    if (status === 200) expect(await response.json()).toEqual({ purged: 0 });
  });

  const withPool = () => leavers(true, clock, db, true);
  async function brought(creator: Maker, seconds = 900, paid = true, start = ASKED) {
    const studio = await maker(),
      gameId = studio.game,
      playerUserId = await books.person();
    const postId = await shownClip(db as unknown as PrismaClient, creator.id, gameId);
    await db.playerBrought.create({ data: { gameId, playerUserId, postId, at: new Date(start) } });
    const charge = paid ? await books.charge(start, { userId: playerUserId }) : null;
    await books.played(playerUserId, gameId, new Date(Date.parse(start) + DAY).toISOString().slice(0, 10), seconds);
    return { gameId, playerUserId, charge };
  }

  it("waits for exactly 15 paid minutes across days, through close and only until final", async () => {
    const one = await maker(),
      { gameId, playerUserId } = await brought(one, 899);
    await books.played(playerUserId, gameId, "2027-03-20", 1);
    await due(one);
    expect(await lastPayOf(true, one.id, clock, db, true)).toMatchObject({ late: true });
    expect(await purge(withPool())).toBe(0);
    expect(await lastDays()).toEqual([[one.id, "2027-03-20"]]);
    expect(await whole(one)).toEqual(kept(one));
    expect(await db.playerBrought.count()).toBe(1);
    await post();
    await books.close("2027-03");
    clock.advance(19 * DAY);
    expect(await purge(withPool())).toBe(0);
    await db.ledgerPeriod.update({ where: { period: "2027-03" }, data: { state: "final" } });
    expect(await purge(withPool())).toBe(1);
    expect(await db.playerBrought.count()).toBe(0);
  });

  it.each(["short", "unpaid", "returned", "too late", "shut"] as const)("does not wait when %s", async reason => {
    const one = await maker();
    const { gameId, playerUserId, charge } = await brought(
      one,
      reason === "short" || reason === "too late" ? 899 : 900,
      reason !== "unpaid",
    );
    if (reason === "returned") await books.refund(charge!, "2027-03-07T12:00:00Z");
    if (reason === "too late") await books.played(playerUserId, gameId, "2027-03-21", 1);
    await due(one);
    const pool = reason !== "shut";
    expect(await lastPayOf(true, one.id, clock, db, pool)).toBeNull();
    expect(await purge(leavers(true, clock, db, pool))).toBe(1);
    expect(await whole(one)).toEqual(GONE);
    expect(await lastDays()).toEqual([]);
    expect(await db.playerBrought.count()).toBe(0);
  });

  it("keeps the original last day when more play arrives while waiting", async () => {
    const one = await maker(),
      { gameId, playerUserId } = await brought(one, 899);
    await owe(one, 1);
    await due(one);
    expect(await purge(withPool())).toBe(0);
    await owe(one, -1);
    clock.advance(DAY);
    await books.played(playerUserId, gameId, "2027-03-21", 1);
    expect(await purge(withPool())).toBe(1);
  });

  it.each(["closed", "final"] as const)("waits for April when a fee arrives after March is %s", async state => {
    const one = await maker();
    await brought(one);
    await due(one);
    expect(await purge(withPool())).toBe(0);
    if (state === "final") await final("2027-03");
    else await books.close("2027-03");
    clock.set("2027-04-09T18:00:00Z");
    expect(await purge(withPool())).toBe(0);
    await post();
    expect(await db.moneyIn.findFirst()).toMatchObject({ period: "2027-04" });
    if (state === "closed") await db.ledgerPeriod.update({ where: { period: "2027-03" }, data: { state: "final" } });
    expect(await purge(withPool())).toBe(0);
    await final("2027-04");
    expect(await purge(withPool())).toBe(1);
  });

  it("stops waiting for uncounted play on day 80 even if March never goes final", async () => {
    const one = await maker();
    await brought(one);
    await due(one);
    expect(await purge(withPool())).toBe(0);
    clock.advance(79 * DAY);
    expect(await purge(withPool())).toBe(0);
    clock.advance(DAY);
    expect(await purge(withPool())).toBe(1);
    expect(await whole(one)).toEqual(GONE);
  });

  it("shows creator pay on all three delete cards only with the pool gate open", async () => {
    const one = await maker(),
      userId = one.id;
    // The routes use the system clock, so the qualifying play must already be in the past.
    await brought(one, 900, true, "2026-08-05T12:00:00Z");
    for (const production of [true, false]) {
      const root = {
        auth: { production, secret: SECRET, baseURL: "https://example.test" },
        placeOf: () => ({ country: "US" }),
      };
      const event = (who: object) =>
        ({
          locals: { root, consent: { errors: false, analytics: false }, ...who },
          params: { section: "delete" },
          request: new Request(root.auth.baseURL),
          setHeaders: () => {},
        }) as never;
      await asRequest(db, async () => {
        const pending = await settings(event({ pendingDeletion: { userId, purgeAfter: at } }));
        const deleting = await section(event({ viewer: { userId } }));
        const suspended = await held(event({ held: { userId, held: {} } }));
        const young = await locked(event({ young: { userId } }));
        const lastPay = production ? null : expect.objectContaining({ late: true });
        expect(pending).toMatchObject({ lastPay });
        expect(deleting).toMatchObject({ lastPay });
        expect(suspended).toMatchObject({ leaving: { lastPay } });
        expect(young).toMatchObject({ leaving: { lastPay } });
      });
    }
  });

  it("with the pool shut the delete card stays byte-equal even after a player qualifies", async () => {
    const one = await maker();
    await owe(one, -10);
    const card = async () => JSON.stringify(await lastPayOf(true, one.id, clock, db, false));
    const before = await card();
    await brought(one);
    clock.advance(DAY);
    expect(await card()).toBe(before);
    expect(await lastPayOf(true, one.id, clock, db, true)).toMatchObject({ late: true });
  });

  it("day 31 cannot finish the 15 minutes even with paid days left", async () => {
    const one = await maker(),
      { gameId, playerUserId } = await brought(one, 899);
    await books.played(playerUserId, gameId, "2027-04-04", 1);
    clock.advance(16 * DAY);
    await due(one);
    expect(await purge(withPool())).toBe(1);
  });

  it("deletes both sides of a tap even with money off and leaves unrelated taps", async () => {
    const one = await maker(),
      other = await maker();
    await brought(one);
    const row = await brought(other);
    const postId = await shownClip(db as unknown as PrismaClient, other.id, other.game);
    await db.playerBrought.create({ data: { gameId: other.game, playerUserId: one.id, postId, at } });
    await due(one);
    expect(await purge(leavers(false, clock, db))).toBe(1);
    expect(await db.playerBrought.findMany({ select: { gameId: true, playerUserId: true } })).toEqual([
      { gameId: row.gameId, playerUserId: row.playerUserId },
    ]);
  });

  it("ends their own and another studio's open pool questions before removing only their answers", async () => {
    const one = await maker(),
      other = await maker();
    await due(one);
    const now = new Date(clock.epochMs());
    const own = await poolAsk(one.id, other.id, now),
      named = await poolAsk(other.id, one.id, now);
    await db.poolAnswer.update({
      where: { askId_userId: { askId: named.id, userId: one.id } },
      data: { answer: "no", answeredAt: now },
    });
    expect(await purge()).toBe(1);
    for (const { id } of [own, named]) {
      expect(await db.poolAsk.findUnique({ where: { id }, include: { answers: true } })).toMatchObject({
        state: "taken_back",
        endedAt: now,
        answers: [{ userId: other.id }],
      });
    }
    expect(await db.poolAnswer.count()).toBe(2);
    expect(await asRequest(db, () => forgetAsks(clock))).toBe(0);
    clock.advance(DAY);
    expect(await asRequest(db, () => forgetAsks(clock))).toBe(2);
    expect(await db.poolAnswer.count()).toBe(0);
  });
});

describe("while money is off", () => {
  const off = () => leavers(false, clock, db);

  it("deletes an account exactly as the purge did before there was money", async () => {
    // What the purge did before: it asked nobody, and nothing of money was deleted.
    const before = (): LeaverMoney => ({ mayGo: () => Promise.resolve(true), closeMoney: () => Promise.resolve(true) });
    const seen: { rows: string[]; asked: string[]; left: string[] }[] = [];
    for (const [id, money] of [
      ["twin-a", before],
      ["twin-b", off],
    ] as const) {
      clock = new TestClock(ASKED);
      files = new Files();
      const one = await maker(id),
        { publicId } = await db.game.findUniqueOrThrow({ where: { id: one.game } });
      for (const key of [
        `files/${publicId}/first/index.html`,
        `pictures/${publicId}/one.png`,
        "photos/of-someone-else.png",
      ])
        await files.put(key, new Uint8Array([1]));
      // Nothing of this kind is in production, so neither twin has it.
      await db.payoutWay.deleteMany();
      await db.payoutPerson.deleteMany();
      await due(one);
      expect(await purge(money())).toBe(1);
      const names = [publicId, one.game, one.photo, one.id, one.name, one.handle, one.phoneNumber],
        plain = (text: string) => names.reduce((said, name, n) => said.replaceAll(name, `<${n}>`), text);
      seen.push({
        rows: (await everything())
          .filter(row => names.some(name => row.includes(`${name}"`) || row.includes(`${name}@`)))
          .map(row => plain(row).replace(/"(?:id|createdAt|updatedAt)": "[^"]*"/g, ""))
          .sort(),
        asked: files.asked.map(plain),
        left: files.keys().map(plain),
      });
    }
    expect(seen[0]!.rows.length).toBeGreaterThan(3);
    expect(seen[0]!.asked).toEqual(expect.arrayContaining(["<2>", "files/<0>/", "pictures/<0>/"]));
    expect(seen[0]!.left).toEqual(["photos/of-someone-else.png"]);
    expect(seen[1]).toEqual(seen[0]!);
    expect(await lastDays()).toEqual([]);
  }, 60_000);

  it("deletes a way to be paid before the first file goes", async () => {
    const one = await maker();
    await due(one);
    files.fails = true;
    await expect(purge(off())).rejects.toThrow("1 account(s) could not be deleted; 0 were.");
    expect([await whole(one), await db.payoutWay.count(), await db.payoutPerson.count()]).toEqual([kept(one), 0, 0]);
    clock.advance(DAY);
    expect(await purge(off())).toBe(1);
    expect([await whole(one), await lastDays()]).toEqual([GONE, []]);
  }, 60_000);

  it("still takes back the open asks that name them, with their answers and with all of their own asks', and deletes their ways and questions", async () => {
    const one = await maker(),
      other = await maker(),
      third = await maker();
    const old = await shares(other.id, { [other.id]: 60, [one.id]: 40 });
    const theirs = await shares(one.id, { [one.id]: 50, [third.id]: 50 }, "open"),
      names = await shares(other.id, { [other.id]: 60, [one.id]: 0, [third.id]: 40 }, "open");
    const apart = await shares(third.id, { [third.id]: 50, [other.id]: 50 }, "open");
    for (const { id } of [one, other]) await question(id, other.id, "Why so few?");
    await due(one);
    expect(await purge(off())).toBe(1);
    expect(await whole(one)).toEqual(GONE);
    expect([await askOf(theirs), await askOf(names), await askOf(apart), await askOf(old)]).toEqual([
      ["taken_back", true, 0],
      ["taken_back", true, 2],
      ["open", false, 2],
      ["agreed", true, 2],
    ]);
    expect(await db.splitShare.count({ where: { userId: one.id } })).toBe(1);
    expect((await db.statementQuestion.findMany()).map(({ userId }) => userId)).toEqual([other.id]);
    expect((await db.payoutWay.findMany({ select: { userId: true } })).map(({ userId }) => userId).sort()).toEqual(
      [other.id, third.id].sort(),
    );
    expect(await lastDays()).toEqual([]);
  }, 60_000);

  it("waits for a payment that is in the books, writes no last day, and ends 80 days after they asked", async () => {
    const one = await maker();
    await db.moneyIn.create({ data: moneyIn(one) });
    await due(one);
    expect(await purge(off())).toBe(0);
    clock.advance(64 * DAY);
    expect(await purge(off())).toBe(0);
    expect([await whole(one), await lastDays()]).toEqual([kept(one), []]);
    clock.advance(DAY);
    expect(await purge(off())).toBe(1);
    expect(await lastDays()).toEqual([]);
  }, 60_000);
});

const moneyIn = ({ id, game }: Maker) => ({
  kind: "extra" as const,
  sourceId: "sale-" + id,
  paymentId: "pay-" + id,
  gameId: game,
  makerUserId: id,
  period: "2027-03",
  cents: 499,
  taxCents: 0,
  feeCents: 44,
  makersCents: 319,
  rukenCents: 136,
  rules: 1,
  at,
});

describe("at the same moment as someone else", () => {
  /** The two times the purge asks. For the last one alone, the first has said yes and closed nothing. */
  const ASKS = ["first", "last"] as const;
  type Ask = (typeof ASKS)[number];
  /** Starts a purge while `hold` has its lock, and runs `then` once that ask of the purge waits for it. */
  async function meets(
    ask: Ask,
    hold: (tx: Parameters<typeof lockLedger>[0]) => Promise<unknown>,
    then: (tx: Parameters<typeof lockLedger>[0]) => Promise<unknown>,
  ) {
    const money = leavers(true, clock, db);
    let purging!: Promise<number>;
    await db.$transaction(
      async tx => {
        await hold(tx);
        purging = purge(ask === "first" ? money : { ...money, mayGo: () => Promise.resolve(true) });
        void purging.catch(() => {});
        await waiting(1);
        await then(tx);
      },
      { timeout: 30_000 },
    );
    return purging;
  }
  /** They can go, as they can't be paid. */
  async function leaver() {
    const one = await maker();
    await refuse(one);
    return one;
  }

  /** The purge has their account, and a row that names them can still be added. With FOR UPDATE, or a changed email, that row would wait for the purge. */
  async function heldButNamed({ id }: Maker) {
    expect(await db.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR NO KEY UPDATE SKIP LOCKED`).toEqual([]);
    expect(await db.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR KEY SHARE SKIP LOCKED`).toEqual([{ id }]);
  }

  it.each(ASKS)(
    "the %s ask: the daily job posts a sale of theirs, and an ask that holds the ledger names them, with no deadlock",
    async when => {
      const one = await leaver(),
        other = await maker();
      await due(one);
      let ask = "";
      expect(
        await meets(when, lockLedger, async tx => {
          if (when === "last") await heldButNamed(one);
          await tx.moneyIn.create({ data: moneyIn(one) });
          ask = (
            await tx.shareAsk.create({
              data: {
                studioUserId: other.id,
                askedAt: at,
                parts: {
                  create: [
                    { userId: other.id, percent: 60 },
                    { userId: one.id, percent: 40 },
                  ],
                },
              },
            })
          ).id;
        }),
      ).toBe(1);
      expect([await whole(one), await askOf(ask), await db.moneyIn.count()]).toEqual([
        GONE,
        ["taken_back", true, 1],
        1,
      ]);
    },
    60_000,
  );

  it("a last pool yes queued behind the purge finds the question taken back", async () => {
    const one = await leaver(),
      other = await maker(),
      { id } = await poolAsk(one.id, other.id);
    await due(one);
    let answering!: Promise<unknown>;
    expect(
      await meets(
        "first",
        tx => tx.$queryRaw`SELECT id FROM "PoolAsk" WHERE id = ${id} FOR UPDATE`,
        async () => {
          answering = asRequest(db, () => answerPool(id, other.id, "yes", clock));
          void answering.catch(() => {});
          await waiting(2);
        },
      ),
    ).toBe(1);
    expect(await answering).toBe("over");
    expect(await db.poolVersion.count()).toBe(0);
    expect(await db.poolAnswer.findMany({ select: { userId: true } })).toEqual([{ userId: other.id }]);
  }, 60_000);

  it.each(ASKS)(
    "the %s ask waits for the last pool yes and preserves the agreement without deadlock",
    async when => {
      const one = await leaver(),
        other = await maker(),
        { id: askId } = await poolAsk(one.id, other.id);
      await due(one);
      expect(
        await meets(
          when,
          tx => tx.$queryRaw`SELECT id FROM "PoolAsk" WHERE id = ${askId} FOR UPDATE`,
          async tx => {
            if (when === "last") await heldButNamed(one);
            await tx.poolAnswer.update({
              where: { askId_userId: { askId, userId: other.id } },
              data: { answer: "yes", answeredAt: at },
            });
            await tx.poolVersion.create({
              data: { studioUserId: one.id, percent: 10, clips: 70, askId, fromPeriod: "2027-04", at },
            });
            await tx.poolAsk.update({ where: { id: askId }, data: { state: "agreed", endedAt: at } });
          },
        ),
      ).toBe(1);
      expect(await whole(one)).toEqual(GONE);
      expect(await db.poolAnswer.count({ where: { askId, answer: "yes" } })).toBe(2);
      expect(await db.poolVersion.findUnique({ where: { askId } })).toMatchObject({ studioUserId: one.id });
    },
    60_000,
  );

  it.each(ASKS)(
    "the %s ask: the last yes to a share of theirs holds the ask, and their share then stays, with no deadlock",
    async when => {
      const one = await leaver(),
        other = await maker(),
        percents = [
          { userId: other.id, percent: 60 },
          { userId: one.id, percent: 40 },
        ];
      const askId = await shares(other.id, { [other.id]: 60, [one.id]: 40 }, "open");
      await due(one);
      expect(
        await meets(
          when,
          tx => tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE id = ${askId} FOR UPDATE`,
          async tx => {
            if (when === "last") await heldButNamed(one);
            await tx.shareAsk.update({ where: { id: askId }, data: { state: "agreed", endedAt: at } });
            await tx.splitVersion.create({
              data: { studioUserId: other.id, fromPeriod: "2027-04", askId, at, shares: { create: percents } },
            });
          },
        ),
      ).toBe(1);
      expect([await whole(one), await askOf(askId), await db.splitShare.count({ where: { userId: one.id } })]).toEqual([
        GONE,
        ["agreed", true, 2],
        1,
      ]);
    },
    60_000,
  );

  it.each(ASKS)(
    "the %s ask: a payout starts, so the purge keeps everything it hadn't deleted yet and ends another day",
    async when => {
      const one = await leaver(),
        { id } = await payout(one, "ready");
      await due(one);
      expect(
        await meets(when, lockLedger, tx =>
          tx.payout.update({ where: { id }, data: { state: "sending", sentCents: 4200, sendingAt: at } }),
        ),
      ).toBe(0);
      expect(await db.user.findUnique({ where: { id: one.id } })).toMatchObject({
        status: "pending_deletion",
        name: one.name,
        phoneNumber: one.phoneNumber,
      });
      // Before the first answer no file goes.
      if (when === "first") expect(await whole(one)).toEqual(kept(one));
      expect([
        await db.payoutPerson.count({ where: { userId: one.id } }),
        await db.deletionRequest.count({ where: { userId: one.id, purgedAt: null } }),
      ]).toEqual([1, 1]);
      await db.payout.update({ where: { id }, data: { state: "failed", endedAt: at } });
      expect(await purge()).toBe(1);
    },
    60_000,
  );

  it("the hourly job comes to the pay of several who go, with no deadlock", async () => {
    const ids: string[] = [];
    let list: string | undefined;
    for (let n = 0; n < 4; n++) {
      const one = await leaver(),
        { id, runId } = await payout(one, "ready", list);
      ids.push(id);
      list = runId;
      await requestDeletion({ prisma: db, clock }, one.id);
    }
    clock.advance(15 * DAY);
    const [gone] = await Promise.all([purge(), ...ids.map(id => asRequest(db, () => setAside(id, clock)))]);
    expect([
      gone,
      await db.payout.count({ where: { state: "left_out" } }),
      await db.payRun.count({ where: { state: "stopped" } }),
      await db.payoutWay.count(),
    ]).toEqual([4, 4, 1, 0]);
  }, 60_000);

  it("another run of the purge", async () => {
    const goes = await maker(),
      waits = await maker();
    await owe(waits, 4200);
    await requestDeletion({ prisma: db, clock }, waits.id);
    await due(goes);
    const both = await Promise.all([purge(), purge()]);
    expect(both[0]! + both[1]!).toBe(1);
    expect([await whole(goes), await whole(waits), await lastDays()]).toEqual([
      GONE,
      kept(waits),
      [[waits.id, "2027-03-20"]],
    ]);
  }, 60_000);
});

describe("the delete card", () => {
  const card = ({ id }: { id: string }, on = true) => lastPayOf(on, id, clock, db);
  const WALLET = { kind: "usdc", address: "wallet", network: "base", last4: "beef" } as const;
  const suspend = (userId: string, until: string | null) =>
    db.accountHold.create({
      data: {
        userId,
        kind: until ? "days" : "for_good",
        until: until && new Date(until),
        reason: "scam",
        fromAt: at,
        madeById: "staff",
      },
    });

  it("speaks of money only to someone who is owed some or has earned some, and never while money is off", async () => {
    const owed = await maker(),
      earned = await maker(),
      neither = await maker(),
      paid = await maker();
    await owe(owed, 35304);
    await books.sale(earned.game, earned.id, "2027-03-02T12:00:00Z");
    await owe(paid, 4200);
    await owe(paid, -4200);
    expect(await Promise.all([owed, earned, neither, paid].map(one => card(one)))).toEqual([
      { cents: 35304, way: "bank", sharers: false, late: true },
      { cents: null, way: "bank", sharers: false, late: true },
      null,
      null,
    ]);
    expect(await Promise.all([owed, earned, neither, paid].map(one => card(one, false)))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  }, 60_000);

  it.each<[string, string, (one: Maker) => Promise<unknown>]>([
    ["none", "no way", ({ id }) => db.payoutWay.deleteMany({ where: { userId: id } })],
    [
      "none",
      "a bank that said no",
      ({ id }) => db.payoutWay.updateMany({ where: { userId: id }, data: { refusedAt: at } }),
    ],
    [
      "usdc",
      "a wallet saved since",
      ({ id }) => db.payoutWay.create({ data: { userId: id, ...WALLET, addedAt: new Date(+at + 1) } }),
    ],
    [
      "usdc",
      "a wallet they said is theirs",
      ({ id }) =>
        db.payoutWay.create({
          data: {
            userId: id,
            ...WALLET,
            addedAt: new Date(+at + 1),
            confirmAskedAt: new Date(+at + 2),
            confirmedAt: new Date(+at + 3),
          },
        }),
    ],
    [
      "confirm",
      "a wallet asked about again since their yes",
      ({ id }) =>
        db.payoutWay.create({
          data: {
            userId: id,
            ...WALLET,
            addedAt: new Date(+at + 1),
            confirmAskedAt: new Date(+at + 3),
            confirmedAt: new Date(+at + 2),
          },
        }),
    ],
    // Saved after the 10th that fixes this month's ways, so the bank is the way that is paid.
    [
      "bank",
      "a bank, and a later wallet asked about again since their yes",
      ({ id }) =>
        db.payoutWay.create({
          data: {
            userId: id,
            ...WALLET,
            addedAt: new Date("2027-05-01"),
            confirmAskedAt: new Date("2027-05-03"),
            confirmedAt: new Date("2027-05-02"),
          },
        }),
    ],
    [
      "young",
      "someone under 18",
      ({ id }) => db.user.update({ where: { id }, data: { adultOn: new Date("2030-01-01") } }),
    ],
    [
      "bank",
      "someone who turns 18 in time",
      ({ id }) => db.user.update({ where: { id }, data: { adultOn: new Date("2027-05-17") } }),
    ],
    ["bank", "a suspension that ends in time", ({ id }) => suspend(id, "2027-05-16T12:00:00Z")],
    [
      "confirm",
      "a wallet nobody said is theirs",
      ({ id }) => db.payoutWay.updateMany({ where: { userId: id }, data: { confirmAskedAt: at } }),
    ],
    [
      "checking",
      "a check that still runs",
      ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { check: "waiting" } }),
    ],
    [
      "tax",
      "a check that still runs, and no tax form",
      ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { check: "waiting", tax: "none" } }),
    ],
    [
      "check",
      "a check they never began",
      ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { check: "none", tax: "none" } }),
    ],
    ["check", "someone who only ever saved a way", ({ id }) => db.payoutPerson.delete({ where: { userId: id } })],
    [
      "cant",
      "someone suspended, who never began the check",
      async ({ id }) => {
        await suspend(id, "2027-05-16T12:00:00Z");
        await db.payoutPerson.delete({ where: { userId: id } });
      },
    ],
    [
      "cant",
      "a check that failed",
      ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { check: "failed" } }),
    ],
    ["tax", "no tax form", ({ id }) => db.payoutPerson.update({ where: { userId: id }, data: { tax: "none" } })],
    ["cant", "an account closed for good", ({ id }) => suspend(id, null)],
    [
      "cant",
      "someone suspended, who can't add a way",
      async ({ id }) => {
        await suspend(id, "2027-05-16T12:00:00Z");
        await db.payoutWay.deleteMany({ where: { userId: id } });
      },
    ],
  ])(
    "says %s for %s",
    async (way, _, but) => {
      const one = await maker();
      await owe(one, 4200);
      await but(one);
      expect(await card(one)).toMatchObject({ cents: 4200, way, sharers: false });
    },
    60_000,
  );

  // Asked on the 13th, the 80 days run from 27 March to 14 June, so the last payday in them is 17 May. A day later it is 15 June.
  it.each([
    ["2027-03-13", "2027-05-17", "2027-05-18"],
    ["2027-03-14", "2027-06-15", "2027-06-16"],
  ])(
    "counts from the day the 14 days end, also once they run: asked on %s",
    async (asked, inTime, tooLate) => {
      clock = new TestClock(asked + "T12:00:00Z");
      const one = await maker(),
        late = await maker();
      for (const [{ id }, day] of [
        [one, inTime],
        [late, tooLate],
      ] as const) {
        await owe({ id }, 4200);
        await db.user.update({ where: { id }, data: { adultOn: new Date(day) } });
      }
      expect([(await card(one))?.way, (await card(late))?.way]).toEqual(["bank", "young"]);
      for (const { id } of [one, late]) await requestDeletion({ prisma: db, clock }, id);
      clock.advance(10 * DAY);
      expect([(await card(one))?.way, (await card(late))?.way]).toEqual(["bank", "young"]);
    },
    60_000,
  );

  it("says the account may stay for the people who share, also when nothing is owed, before and after they ask", async () => {
    const owed = await maker(),
      gave = await maker(),
      alone = await maker(),
      other = await books.person();
    for (const one of [owed, alone]) {
      await owe(one, 4200);
      await refuse(one);
    }
    await shares(owed.id, { [owed.id]: 60, [other]: 40 });
    await shares(gave.id, { [other]: 100 });
    const cards = () => Promise.all([owed, gave, alone].map(one => card(one))),
      said: Awaited<ReturnType<typeof cards>> = [
        { cents: 4200, way: "none", sharers: true, late: true },
        { cents: null, way: "nothing", sharers: true, late: true },
        { cents: 4200, way: "none", sharers: false, late: false },
      ];
    expect(await cards()).toEqual(said);
    expect(await card(gave, false)).toBeNull();
    for (const { id } of [owed, gave, alone]) await requestDeletion({ prisma: db, clock }, id);
    expect(await cards()).toEqual(said);
    clock.advance(15 * DAY);
    expect(await purge()).toBe(1);
    expect([await whole(owed), await whole(gave), await whole(alone)]).toEqual([kept(owed), kept(gave), GONE]);
  }, 60_000);

  it.each<[PayoutState, boolean]>([
    ["sending", true],
    ["sent", true],
    ["ready", false],
    ["paid", false],
    ["returned", false],
  ])(
    "with nothing else owed, and a last pay that is %s: may the account stay longer? %s",
    async (state, late) => {
      const one = await maker(),
        said = late ? { cents: null, way: "nothing" as const, sharers: false, late } : null;
      await payout(one, state);
      expect(await card(one)).toEqual(said);
      expect(await card(one, false)).toBeNull();
      await requestDeletion({ prisma: db, clock }, one.id);
      expect(await card(one)).toEqual(said);
    },
    60_000,
  );

  it("promises no money that is held or only pays back a debt, and names the people who share", async () => {
    const held = await maker(),
      owes = await maker();
    await db.moneyHold.create({
      data: {
        studioUserId: held.id,
        period: "2027-02",
        cents: 900,
        says: "We are looking.",
        byId: "staff",
        at,
        parts: { create: { userId: held.id, cents: 900 } },
      },
    });
    await shares(held.id, { [held.id]: 60, [owes.id]: 40 });
    await owe(owes, -500);
    await books.sale(owes.game, owes.id, "2027-03-02T12:00:00Z");
    expect([await card(held), await card(owes)]).toEqual([
      { cents: null, way: "cant", sharers: true, late: true },
      { cents: null, way: "cant", sharers: false, late: true },
    ]);
  }, 60_000);

  it("still says what to do first when one open month lost money and a later one brings more", async () => {
    clock = new TestClock("2027-04-12T18:00:00Z");
    const [none, some, only] = [await maker(), await maker(), await maker()];
    await db.ledgerPeriod.createMany({ data: { period: "2027-03" }, skipDuplicates: true });
    for (const { id, game } of [none, some, only]) {
      await db.studioLine.create({
        data: {
          makerUserId: id,
          period: "2027-03",
          kind: "dispute",
          refId: "lost-" + id,
          cents: -4000,
          gameId: game,
          at,
        },
      });
      await db.payoutWay.deleteMany({ where: { userId: id } });
    }
    await owe(some, 1000);
    for (const { id, game } of [none, some]) await books.sale(game, id, "2027-04-02T12:00:00Z");
    // Without a way to be paid it can't come, so the card says to add one. The last has only the loss, so there is nothing to add one for.
    const first = { cents: null, way: "none", sharers: false, late: false } as const;
    expect([await card(none), await card(some), await card(only)]).toEqual([first, first, null]);
  }, 60_000);

  it.each<[string, number, number, LastPay | null, number]>([
    ["nothing", 10_000, 0, { cents: 10_000, way: "bank", sharers: false, late: true }, 10_000],
    ["some of it", 10_000, 4000, { cents: null, way: "bank", sharers: false, late: true }, 6000],
    ["all but a cent", 10_000, 9999, { cents: null, way: "bank", sharers: false, late: true }, 1],
    ["all of it", 10_000, 10_000, { cents: null, way: "cant", sharers: false, late: true }, 0],
    ["more than that", 10_000, 12_000, { cents: null, way: "cant", sharers: false, late: true }, 0],
  ])(
    "names no more than payday pays once a month that isn't final took %s",
    async (_, owed, lost, said, paid) => {
      const one = await maker();
      await owe(one, owed);
      await db.ledgerPeriod.createMany({ data: { period: "2027-03" }, skipDuplicates: true });
      if (lost)
        await db.studioLine.create({
          data: {
            makerUserId: one.id,
            period: "2027-03",
            kind: "dispute",
            refId: "lost-" + one.id,
            cents: -lost,
            gameId: one.game,
            at,
          },
        });
      expect(await card(one)).toEqual(said);
      const listed = async () => Number((await asRequest(db, () => payeesOf([one.id], clock))).get(one.id)!.owedCents);
      // A payday inside the 14 days still pays all of it, so no lower sum is named as if it were the whole.
      await requestDeletion({ prisma: db, clock }, one.id);
      expect([await card(one), await listed()]).toEqual([said, owed]);
      clock.advance(15 * DAY);
      await purge();
      expect(await listed()).toBe(paid);
    },
    60_000,
  );
});

it("someone who waits for money and for a case about harm to a child at once loses nothing to either", async () => {
  const one = await maker(),
    { publicId } = await db.game.findUniqueOrThrow({ where: { id: one.game } });
  await owe(one, 4200);
  // What our AI found in a post of theirs, before the Owner has a case about it.
  await db.aiLook.create({
    data: {
      kind: "talk",
      thingId: "post",
      personId: one.id,
      state: "waiting",
      dueAt: at,
      at,
      scores: { harm: ["the words"] },
    },
  });
  await due(one);
  const waiting = async () => [
    await db.aiLook.count(),
    await db.payoutWay.count(),
    await db.payoutPerson.count(),
    await db.deletionRequest.count({ where: { purgedAt: null } }),
  ];
  expect([await purge(), await whole(one), await waiting()]).toEqual([0, kept(one), [1, 1, 1, 1]]);

  // The end of a purge meets both, or finds the harm only after their money was closed.
  const { id } = await db.deletionRequest.findFirstOrThrow(),
    end = (goes: boolean) =>
      finishDeletion(db, id, one.id, new Date(clock.epochMs()), SECRET, [publicId], async tx => {
        await tx.payoutWay.deleteMany({ where: { userId: one.id } });
        await tx.payoutPerson.deleteMany({ where: { userId: one.id } });
        return goes;
      });
  expect([await end(false), await whole(one), await waiting()]).toEqual([false, kept(one), [1, 1, 1, 1]]);
  expect([await end(true), await whole(one), await waiting()]).toEqual(["waits", kept(one), [1, 1, 1, 1]]);

  // They were paid. The harm still waits, and their name and page with it.
  await owe(one, -4200);
  expect([await purge(), (await whole(one)).slice(0, 2), await db.aiLook.count()]).toEqual([
    0,
    ["pending_deletion", one.name],
    1,
  ]);
  // The Owner has the case.
  await db.aiLook.deleteMany();
  expect([await purge(), await whole(one)]).toEqual([1, GONE]);
}, 60_000);

it("a preview's old accounts wait for their money too", async () => {
  const one = await maker();
  await db.user.update({
    where: { id: one.id },
    data: { email: one.id + "@preview.ruken.invalid", createdAt: new Date("2027-02-20") },
  });
  await owe(one, 4200);
  const clean = () =>
    purgePreviewAccounts({ prisma: db, clock, files, secret: SECRET, money: leavers(true, clock, db) });
  await clean();
  expect([await whole(one), await lastDays()]).toEqual([kept(one), [[one.id, "2027-03-05"]]]);
  await owe(one, -4200);
  await clean();
  expect(await whole(one)).toEqual(GONE);
}, 60_000);

it("a sharer who is gone keeps no maker waiting, and their part is the maker's", async () => {
  // Neither can be paid, so only the month they share could hold the maker.
  const [one, gone, other] = [await maker(), await maker(), await maker()];
  await refuse(one);
  await shares(one.id, { [one.id]: 60, [gone.id]: 40 });
  // All of the other studio's money goes to someone who is gone, so it is its maker's again.
  await shares(other.id, { [gone.id]: 100 });
  await books.sale(other.game, other.id, "2027-03-02T12:00:00Z");
  await db.user.update({ where: { id: gone.id }, data: { status: "deleted" } });
  await db.moneyLeaving.create({ data: { userId: gone.id, lastDay: new Date("2027-02-10"), at } });
  await due(one);
  await due(other);
  expect(await purge()).toBe(1);
  expect([await whole(one), await whole(other)]).toEqual([GONE, kept(other)]);
}, 60_000);
