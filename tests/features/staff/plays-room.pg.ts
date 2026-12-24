import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { addMonths } from "../../../src/features/money/calendar.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { playsRoom, type Access } from "../../../src/features/staff/staff.ts";
import type { PlaysView } from "../../../src/features/staff/rooms/plays.browser.ts";
import { asRequest, moneyDay, takingsSaying } from "../../support/books.ts";
import { finalMonth, goesFinal, heldOf } from "../../support/final-month.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The plays behind a share. The month is the one `finalMonth` makes: one game got 856 of the pool and another studio's 554. `one` played 3 hours
// of the first and brought 671 of it, and `two` played 1 hour and brought 184. Who opens the page is in powers.pg.ts, and the press in holds-room.pg.ts.
const NOOR = "playsnoor".padEnd(24, "0"), AVA = "playsava".padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], made: Awaited<ReturnType<typeof finalMonth>>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const [id, job] of [[NOOR, "money"], [AVA, "owner"]] as const) {
    await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
    await atWork(db, id, job);
  }
}, 60_000);
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  made = await finalMonth(db);
  await db.makerPage.deleteMany({ where: { handle: "pixel-fern" } });
  await db.makerPage.create({ data: { userId: made.studio, handle: "pixel-fern", name: "Pixel Fern" } });
});
const looks = (asked: Record<string, string> = {}, reader = NOOR, job = "money"): Promise<PlaysView> => asRequest(db, () => playsRoom({ userId: reader, staff: { job } } as Access, new URLSearchParams(asked)));
/** Who shares the studio's month and what each is still owed of it, in the order of their ids. */
const sharers = (studio: number, sharer: number) => [{ id: made.studio, percent: 60, owed: studio }, { id: made.sharer, percent: 40, owed: sharer }].sort((a, b) => a.id < b.id ? -1 : 1).map(({ percent, owed }) => ({ percent, owed }));

describe("picking a game", () => {
  it("starts with the newest final month and the biggest shares of every studio", async () => {
    const { month, studio, game, theirs } = made, view = await looks();
    expect(view).toMatchObject({ months: [month], month, at: "", missing: false, studio: null, game: null, two: true });
    expect(view.games).toEqual([{ id: game, name: "A game", studio, cents: 856 }, { id: theirs, name: "A game", studio: expect.any(String), cents: 554 }]);
  });

  it("finds a studio by its address, however it is typed, with what a hold of its month can take", async () => {
    const { studio, game } = made, its = { id: studio, name: studio, owed: 1175, people: sharers(705, 470) };
    for (const at of ["pixel-fern", " https://ruken.io/Pixel-Fern/ ", "@pixel-fern"]) {
      const view = await looks({ at });
      expect(view).toMatchObject({ at: "pixel-fern", missing: false, studio: its, game: null });
      expect(view.games.map(({ id }) => id)).toEqual([game]);
    }
  });

  it("says when nobody has that address, and when they made nothing that month", async () => {
    for (const at of ["nobody-here", "no spaces", "a\0b", "x".repeat(500)]) expect(await looks({ at }), at).toMatchObject({ missing: true, studio: null, games: [] });
    await db.makerPage.update({ where: { handle: "pixel-fern" }, data: { userId: made.one } });
    expect(await looks({ at: "pixel-fern" })).toMatchObject({ missing: false, studio: null, games: [] });
  });

  it("shows the newest month for one that isn't final or can't be read, and nothing before any is", async () => {
    const { month, books } = made;
    for (const wrong of [addMonths(month, 1), "2027-13", "", "a\0b"]) expect((await looks({ month: wrong })).month).toBe(month);
    await books.clear();
    expect(await looks({ at: "pixel-fern", game: made.game })).toEqual({ months: [], month: null, at: "pixel-fern", missing: false, games: [], studio: null, game: null, two: false, law: false, now: expect.any(Number) });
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
    const { month, studio, game, one, two } = made, view = await looks({ month, game });
    expect(view).toMatchObject({ month, studio: { id: studio, owed: 1175, people: sharers(705, 470) }, game: { id: game, name: "A game", cents: 856, left: 856, more: false } });
    expect(view.game!.accounts!).toEqual([{ id: one, own: false, made: expect.any(String), seconds: 3 * 3600, weight: "671428571428", held: null }, { id: two, own: false, made: expect.any(String), seconds: 3600, weight: "184642857142", held: null }]);
    const { createdAt } = await db.user.findUniqueOrThrow({ where: { id: one } });
    expect(view.game!.accounts![0]!.made).toBe(createdAt.toISOString());
  });

  it("knows the reader's own account, and lets only the owner and Leads say that the law is why", async () => {
    const { game, one } = made, view = await looks({ game }, one, "lead");
    expect([view.law, view.game!.accounts!.map(({ own }) => own), (await looks({ game })).law]).toEqual([true, [true, false], false]);
  });

  it("says what is left after a hold and which account is held, and all of it again once that is paid", async () => {
    const { month, studio, game, one } = made, { id } = await heldOf(db, { month, studio }, { game, people: [one] });
    // 1,175 less 671, of which the studio's own part is 403.
    expect(await looks({ game })).toMatchObject({ game: { cents: 856, left: 185, accounts: [{ held: 671 }, { held: null }] }, studio: { owed: 504, people: sharers(302, 202) } });
    await db.moneyHold.update({ where: { id }, data: { state: "paid", endedAt: new Date(), askId: "ask" } });
    expect((await looks({ game })).game).toMatchObject({ cents: 856, left: 856, accounts: [{ held: null }, { held: null }] });
  });

  it("still counts what someone who left brought", async () => {
    const { game, one } = made;
    await db.user.update({ where: { id: one }, data: { status: "deleted" } });
    expect((await looks({ game })).game!.accounts![0]).toMatchObject({ id: one, weight: "671428571428" });
  });

  it("has no accounts to tick once the shares don't come out the same", async () => {
    const { game, two } = made;
    await db.$transaction([db.$executeRaw`SET LOCAL session_replication_role = replica`, db.$executeRaw`DELETE FROM "PlayDay" WHERE "userId" = ${two}`]);
    expect((await looks({ game })).game).toMatchObject({ cents: 856, left: 856, accounts: null, more: false });
  });

  it("goes back to the list for a game with no share that month", async () => {
    for (const game of ["nogame", "a b", "a\0b", "x".repeat(65)]) expect(await looks({ game }), game).toMatchObject({ game: null, studio: null, games: [{ id: made.game }, { id: made.theirs }] });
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
      const { accounts, more } = (await looks({ game, ...show !== undefined && { show } })).game!;
      return [accounts!.length, more];
    };
    expect([await shown(), await shown("5"), await shown("-1"), await shown("lots"), await shown("200"), await shown("1e99")]).toEqual([[100, true], [100, true], [100, true], [100, true], [101, false], [101, false]]);
  }, 60_000);
});
