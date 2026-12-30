import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { addMonths, monthOf } from "../../../src/features/money/calendar.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { inLedger, openMonth, postEntry } from "../../../src/features/money/store/ledger.ts";
import { playsRoom, rowKey, type Access } from "../../../src/features/staff/staff.ts";
import type { PlaysView } from "../../../src/features/staff/rooms/plays.browser.ts";
import { asRequest, moneyDay, takingsSaying } from "../../support/books.ts";
import { sealKey } from "../../support/code-app.ts";
import { finalMonth, goesFinal, heldOf } from "../../support/final-month.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The plays behind a share. The month is the one `finalMonth` makes: one game got 856 of the pool and another studio's 554. `one` played 3 hours
// of the first and brought 671 of it, and `two` played 1 hour and brought 184. Who opens the page is in powers.pg.ts, and the press in holds-room.pg.ts.
const origin = "http://localhost:5173",
  root = {
    auth: { baseURL: origin, secret: "test", production: false },
    staff: { sealKey },
  } as unknown as App.Locals["root"];
const NOOR = "playsnoor".padEnd(24, "0"),
  AVA = "playsava".padEnd(24, "0"),
  OWN = "Some of this money is yours, so someone else on staff looks at it.";
let database: TestDatabase, db: TestDatabase["prisma"], made: Awaited<ReturnType<typeof finalMonth>>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const [id, job] of [
    [NOOR, "money"],
    [AVA, "owner"],
  ] as const) {
    await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
    await atWork(db, id, job);
  }
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  // The books' people have the same ids in every test, and some of them leave.
  await db.user.updateMany({ where: { status: "deleted" }, data: { status: "active" } });
  made = await finalMonth(db);
  await db.makerPage.deleteMany({ where: { handle: "pixel-fern" } });
  await db.makerPage.create({ data: { userId: made.studio, handle: "pixel-fern", name: "Pixel Fern" } });
});
const looks = (asked: Record<string, string> = {}, reader = NOOR, job = "money"): Promise<PlaysView> =>
  asRequest(db, () => playsRoom({ userId: reader, staff: { job } } as Access, new URLSearchParams(asked), root));
/** An account as the page has it. */
const rowOf = (userId: string) => rowKey(sealKey, made.month, made.game)(userId);
const lines = () =>
  db.staffRecord.findMany({
    where: { action: "account.whose" },
    orderBy: { at: "asc" },
    select: { actorId: true, room: true, subjectKind: true, subjectId: true, why: true, detail: true, doneAlone: true },
  });
/** Asks whose account a row is. */
async function whose(more: object = {}, reader = NOOR, job = "money") {
  const { POST } = await import("../../../src/routes/api/staff/money/plays/+server.ts"),
    body = { studio: made.studio, month: made.month, game: made.game, account: rowOf(made.one), why: "money", ...more };
  const event = {
    params: {},
    url: new URL(origin),
    locals: {
      root,
      viewer: { userId: reader, name: reader },
      staff: { userId: reader, sessionId: reader + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
    request: new Request(origin, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json" },
    }),
  } as never;
  const response = await asRequest(db, async () => POST(event)),
    raw = await response.text();
  return { status: response.status, ...(raw ? (JSON.parse(raw) as object) : {}) } as {
    status: number;
    [key: string]: unknown;
  };
}
/** Who shares the studio's month and what each is still owed of it, in the order of their ids. */
const sharers = (studio: number, sharer: number) =>
  [
    { id: made.studio, percent: 60, owed: studio },
    { id: made.sharer, percent: 40, owed: sharer },
  ]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map(({ percent, owed }) => ({ percent, owed }));

describe("picking a game", () => {
  it("starts with the newest final month and the biggest shares of every studio", async () => {
    const { month, studio, game, theirs } = made,
      view = await looks();
    expect(view).toMatchObject({ months: [month], month, at: "", missing: false, studio: null, game: null, two: true });
    expect(view.games).toEqual([
      { id: game, name: "A game", studio, cents: 856 },
      { id: theirs, name: "A game", studio: expect.any(String), cents: 554 },
    ]);
  });

  it("finds a studio by its address, however it is typed, with what a hold of its month can take", async () => {
    const { studio, game } = made,
      its = { id: studio, name: studio, owed: 1175, people: sharers(705, 470) };
    for (const at of ["pixel-fern", " https://ruken.io/Pixel-Fern/ ", "@pixel-fern"]) {
      const view = await looks({ at });
      expect(view).toMatchObject({ at: "pixel-fern", missing: false, studio: its, game: null });
      expect(view.games.map(({ id }) => id)).toEqual([game]);
    }
  });

  it("says when nobody has that address, and when they made nothing that month", async () => {
    for (const at of ["nobody-here", "no spaces", "a\0b", "x".repeat(500)])
      expect(await looks({ at }), at).toMatchObject({ missing: true, studio: null, games: [] });
    await db.makerPage.update({ where: { handle: "pixel-fern" }, data: { userId: made.one } });
    expect(await looks({ at: "pixel-fern" })).toMatchObject({ missing: false, studio: null, games: [] });
  });

  it("shows the newest month for one that isn't final or can't be read, and nothing before any is", async () => {
    const { month, books } = made;
    for (const wrong of [addMonths(month, 1), "2027-13", "", "a\0b"])
      expect((await looks({ month: wrong })).month).toBe(month);
    await books.clear();
    expect(await looks({ at: "pixel-fern", game: made.game })).toEqual({
      months: [],
      month: null,
      at: "pixel-fern",
      missing: false,
      games: [],
      studio: null,
      game: null,
      two: false,
      own: false,
      law: false,
    });
  });

  it("lets a second person be asked for only when there is one apart from the studio's own people", async () => {
    await db.staffMember.updateMany({ where: { userId: AVA }, data: { pausedAt: new Date() } });
    expect((await looks()).two).toBe(false);
    await db.staffMember.updateMany({ where: { userId: AVA }, data: { pausedAt: null } });
    made = await finalMonth(db, { friend: AVA });
    expect([(await looks()).two, (await looks({ game: made.game })).two]).toEqual([true, false]);
  });
});

describe("the plays behind one game", () => {
  it("has each account with its hours and what it brought, the most first, and says nobody's name", async () => {
    const { month, studio, game, one, two } = made,
      view = await looks({ month, game });
    expect(view).toMatchObject({
      month,
      studio: { id: studio, owed: 1175, people: sharers(705, 470) },
      game: { id: game, name: "A game", cents: 856, left: 856, more: false },
    });
    expect(view.game!.accounts!).toEqual([
      { id: rowOf(one), gone: false, made: expect.any(String), seconds: 3 * 3600, weight: "671428571428", held: null },
      { id: rowOf(two), gone: false, made: expect.any(String), seconds: 3600, weight: "184642857142", held: null },
    ]);
    // An id would open the account without a why, and a row of another game or month is another row.
    for (const id of [one, two]) expect(JSON.stringify(view)).not.toContain(id);
    expect(
      new Set([
        rowOf(one),
        rowOf(two),
        rowKey(sealKey, addMonths(month, 1), game)(one),
        rowKey(sealKey, month, made.theirs)(one),
      ]).size,
    ).toBe(4);
    const { createdAt } = await db.user.findUniqueOrThrow({ where: { id: one } });
    expect(view.game!.accounts![0]!.made).toBe(createdAt.toISOString());
  });

  it("lets only the owner and Leads say that the law is why", async () => {
    const { game } = made;
    expect([(await looks({ game }, AVA, "owner")).law, (await looks({ game })).law]).toEqual([true, false]);
  });

  it("says what is left after a hold and which account is held, and all of it again once that is paid", async () => {
    const { month, studio, game, one } = made,
      { id } = await heldOf(db, { month, studio }, { game, people: [one] });
    // 1,175 less 671, of which the studio's own part is 403.
    expect(await looks({ game })).toMatchObject({
      game: { cents: 856, left: 185, accounts: [{ held: 671 }, { held: null }] },
      studio: { owed: 504, people: sharers(302, 202) },
    });
    await db.moneyHold.update({ where: { id }, data: { state: "paid", endedAt: new Date(), askId: "ask" } });
    expect((await looks({ game })).game).toMatchObject({
      cents: 856,
      left: 856,
      accounts: [{ held: null }, { held: null }],
    });
  });

  it("counts all that a hold covers, also when some of it was sent already", async () => {
    const { month, studio, sharer, game, one } = made;
    await asRequest(db, () =>
      inLedger(async tx => {
        await postEntry(tx, {
          key: "payout:early:start",
          period: await openMonth(tx, monthOf(Date.now())),
          kind: "transfer",
          lines: [
            [`maker:${sharer}:payable`, 470n],
            ["coinflow:held", -470n],
          ],
        });
      }),
    );
    // 671 is covered, and only the studio's 403 of it wasn't sent yet.
    expect((await heldOf(db, { month, studio }, { game, people: [one] })).cents).toBe(403);
    expect((await looks({ game })).game).toMatchObject({ left: 185, accounts: [{ held: 671 }, { held: null }] });
  });

  it("still counts what someone who left brought, and says that their account is gone", async () => {
    const { game, one } = made;
    await db.user.update({ where: { id: one }, data: { status: "deleted" } });
    expect((await looks({ game })).game!.accounts![0]).toMatchObject({
      id: rowOf(one),
      gone: true,
      weight: "671428571428",
    });
  });

  it("has no accounts to tick once the shares don't come out the same", async () => {
    const { game, two } = made;
    await db.$transaction([
      db.$executeRaw`SET LOCAL session_replication_role = replica`,
      db.$executeRaw`DELETE FROM "PlayDay" WHERE "userId" = ${two}`,
    ]);
    expect((await looks({ game })).game).toMatchObject({ cents: 856, left: 856, accounts: null, more: false });
  });

  it("goes back to the list for a game with no share that month", async () => {
    for (const game of ["nogame", "a b", "a\0b", "x".repeat(65)])
      expect(await looks({ game }), game).toMatchObject({
        game: null,
        studio: null,
        games: [{ id: made.game }, { id: made.theirs }],
      });
  });

  it("shows 100 accounts, and more when asked", async () => {
    const { game, books, month } = made;
    // The month is made again with more accounts than one page shows.
    await books.clear();
    for (let n = 0; n < 101; n++) {
      const userId = await books.person();
      await books.charge(`${month}-05T18:00:00Z`, { userId });
      await books.played(userId, game, `${month}-06`, 3600);
    }
    await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
    await goesFinal(db, month);
    const shown = async (show?: string) => {
      const { accounts, more } = (await looks({ game, ...(show !== undefined && { show }) })).game!;
      return [accounts!.length, more];
    };
    expect([
      await shown(),
      await shown("5"),
      await shown("-1"),
      await shown("lots"),
      await shown("200"),
      await shown("1e99"),
    ]).toEqual([
      [100, true],
      [100, true],
      [100, true],
      [100, true],
      [101, false],
      [101, false],
    ]);
  }, 60_000);
});

describe("whose account it is", () => {
  beforeEach(async () => {
    await db.rateLimit.deleteMany();
  });

  it("says the name and where it opens, once the why is written down", async () => {
    const { one } = made,
      before = (await lines()).length;
    await db.user.update({ where: { id: one }, data: { name: "Night Owl", phoneNumber: "+13125550177" } });
    // Not one word more: no phone, no sign-ins and no extras.
    expect(await whose()).toEqual({ status: 200, name: "Night Owl", href: null });
    expect((await lines()).slice(before)).toEqual([
      {
        actorId: NOOR,
        room: "money_held",
        subjectKind: "account",
        subjectId: one,
        why: "Money",
        detail: { why: "money" },
        doneAlone: false,
      },
    ]);
  });

  it("says nothing for a row that isn't of this page, an account's own id or one that is gone, and writes no line", async () => {
    const { one, theirs } = made,
      before = (await lines()).length;
    for (const wrong of [
      { account: one },
      { account: "nobody" },
      { game: theirs },
      { month: addMonths(made.month, 1) },
      { studio: made.sharer },
    ])
      expect((await whose(wrong)).status, JSON.stringify(wrong)).toBe(409);
    for (const wrong of [
      { why: "nosy" },
      { why: undefined },
      { account: { not: "" } },
      { month: "2027-13" },
      { more: true },
    ])
      expect((await whose(wrong)).status, JSON.stringify(wrong)).toBe(400);
    expect((await whose({ why: "law" })).status).toBe(404);
    await db.user.update({ where: { id: one }, data: { status: "deleted" } });
    expect(await whose()).toEqual({ status: 404 });
    expect(await lines()).toHaveLength(before);
  });
});

describe("a studio whose money is partly the reader's own", () => {
  it.each(["maker", "friend"] as const)(
    "says nothing of its plays to its %s while somebody else can look",
    async part => {
      made = await finalMonth(db, { [part]: AVA });
      await db.makerPage.updateMany({ where: { handle: "pixel-fern" }, data: { userId: made.studio } });
      const { month, game, theirs } = made,
        nothing = {
          months: [month],
          month,
          missing: false,
          games: [],
          studio: null,
          game: null,
          two: false,
          own: true,
          law: true,
        };
      expect([await looks({ game }, AVA, "owner"), await looks({ at: "pixel-fern" }, AVA, "owner")]).toEqual([
        { ...nothing, at: "" },
        { ...nothing, at: "pixel-fern" },
      ]);
      expect(await whose({}, AVA, "owner")).toEqual({ status: 409, says: OWN });
      // Another studio's is open to them, and theirs to everyone else.
      expect(await looks({ game: theirs }, AVA, "owner")).toMatchObject({ own: false, game: { id: theirs } });
      expect(await looks({ game })).toMatchObject({ own: false, game: { id: game } });
    },
  );

  it("opens for someone truly alone, and the record says so", async () => {
    made = await finalMonth(db, { maker: AVA });
    await db.staffMember.updateMany({ where: { userId: NOOR }, data: { pausedAt: new Date() } });
    const before = (await lines()).length;
    expect(await looks({ game: made.game }, AVA, "owner")).toMatchObject({ own: false, game: { id: made.game } });
    expect((await whose({}, AVA, "owner")).status).toBe(200);
    expect((await lines()).slice(before)).toMatchObject([{ actorId: AVA, subjectId: made.one, doneAlone: true }]);
    await db.staffMember.updateMany({ where: { userId: NOOR }, data: { pausedAt: null } });
  });
});
