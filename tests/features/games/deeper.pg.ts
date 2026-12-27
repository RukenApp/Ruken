import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { countClipDays, gamesLike, keepWhatBrought, numbers, playedOnTablet, type Deeper } from "../../../src/features/games/games.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What brought players, what they played on, where they live, and how clips do in the feed: kept once, added up, and masked.

const few = "Fewer than 10", DAY_MS = 86_400_000;
const clock = new TestClock("2027-02-20T18:00:00Z"), now = clock.epochMs();
const { id: gameId, slug, makerUserId, pullId, publicId } = GAMES[3];
const clip = (hex: string, shape = "upright") => `${shape}-${hex.repeat(16)}`;
let database: TestDatabase, db: TestDatabase["prisma"], made = 0;
const handle = databasePerRequest(() => database.prisma, () => {});
const request = (work: () => Promise<void>) => handle({ event: {} as never, resolve: async () => { await work(); return new Response(); } });
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.gameClip.deleteMany({ where: { gameId } });
  await db.gameClip.createMany({ data: ([["a", "upright", 0], ["b", "upright", 1], ["c", "wide", 0]] as const).map(([hex, shape, position]) => ({
    gameId, shape, position, key: `clips/${publicId}/${clip(hex, shape)}.mp4`, durationMs: 15_000, bytes: 10, contentType: "video/mp4", ladder: [360], encodedAt: new Date(now) })) });
}, 60_000);
afterAll(async () => { await database?.stop(); });

const person = async (countryCode: string | null = null) => {
  const id = "deeper-" + ++made;
  await db.user.create({ data: { id, name: id, email: id + "@test.ruken.invalid", countryCode } });
  return id;
};
/** A play of 6 minutes, or of one. */
async function play(userId: string | null, { game = { gameId, pullId } as { gameId: string; pullId: string }, ago = 1, basis = "member" as "member" | "staff" | "free_game", minutes = 6 } = {}) {
  const id = String(++made).padStart(22, "0"), startedAt = new Date(now - ago * DAY_MS);
  await db.playPass.create({ data: { id, userId, ...game, madeAt: startedAt, expiresAt: new Date(+startedAt + 60_000) } });
  await db.playSession.create({ data: { id, userId, ...game, startedAt, basis, passId: id, tokenHash: "a".repeat(64) } });
  await db.playBeat.createMany({ data: Array.from({ length: minutes * 2 }, (_, i) => ({ sessionId: id, receivedAt: new Date(+startedAt + (i + 1) * 30_000), attentive: true })) });
  return id;
}
const deeper = async (period: "7d" | "all" = "7d") => (await numbers(slug, makerUserId, period, { clock, deeper: true }) as { deeper: Deeper }).deeper;

it("counts a live game's clips by day, adds up, and leaves out its maker, other clips and games that aren't live", async () => {
  await request(async () => {
    const seen = (name: string, more = {}) => ({ publicId, name, shown: true, watched: false, played: false, ...more });
    const viewer = await person();
    const all = [seen(clip("c", "wide")), seen(clip("a"), { watched: true, played: true }), seen(clip("f")), { ...seen(clip("a")), publicId: "zzzzzzzzzz" }];
    await Promise.all(Array.from({ length: 12 }, (_, i) => countClipDays(i % 2 ? all : [...all].reverse(), i % 3 ? viewer : null, clock)));
    await countClipDays(all, makerUserId, clock);
    await countClipDays([seen(clip("a"))], null, new TestClock("2027-02-19T18:00:00Z"));
    await countClipDays([seen(clip("b"))], null, new TestClock("2027-01-01T18:00:00Z"));
    const rows = await db.clipDay.findMany({ orderBy: [{ clip: "asc" }, { day: "asc" }] });
    expect(rows.map(({ clip, day, shown, watched, played }) => [clip, day.toISOString().slice(0, 10), shown, watched, played])).toEqual([
      [clip("a"), "2027-02-19", 1, 0, 0], [clip("a"), "2027-02-20", 12, 12, 12], [clip("b"), "2027-01-01", 1, 0, 0], [clip("c", "wide"), "2027-02-20", 12, 0, 0]]);
    await db.game.update({ where: { id: gameId }, data: { state: "taken_off" } });
    await countClipDays(all, null, clock);
    await db.game.update({ where: { id: gameId }, data: { state: "live" } });
    expect(await db.clipDay.findMany({ orderBy: [{ clip: "asc" }, { day: "asc" }] })).toEqual(rows);
  });
});

it("keeps what brought a play once, only for one that Numbers counts, and an iPad that says it's a Mac becomes a tablet", async () => {
  await request(async () => {
    const mine = await play(await person()), staff = await play(await person(), { basis: "staff" }), nobody = await play(null, { basis: "free_game" });
    await keepWhatBrought(mine, "search", "computer");
    await keepWhatBrought(mine, "feed", "phone");
    for (const id of [staff, nobody, "no-such-play"]) await keepWhatBrought(id, "feed", "phone");
    expect(await db.playCame.findMany()).toEqual([{ sessionId: mine, source: "search", device: "computer" }]);
    await playedOnTablet(mine);
    await playedOnTablet("no-such-play");
    expect(await db.playCame.findMany()).toMatchObject([{ device: "tablet" }]);
    await db.playCame.deleteMany();
    await playedOnTablet(mine);
    expect(await db.playCame.count()).toBe(0);
  });
});

it("says each person's first play once, as parts of the groups of 10 or more, and nothing at all where it is shut", async () => {
  await request(async () => {
    for (let i = 0; i < 24; i++) {
      const userId = await person(i < 14 ? "US" : i < 17 ? "MX" : i < 23 ? "BR" : null);
      // 12 from a clip and 2 from a game page that a clip opened are one group of 14. 10 from Search. The first 12 played for 6 minutes.
      const first = await play(userId, { minutes: i < 12 ? 6 : 1 });
      await keepWhatBrought(first, i < 12 ? "feed" : i < 14 ? "feed_page" : "search", i < 20 ? "phone" : "computer");
      // They came back from their own page, which changes nothing.
      const again = await play(userId, { ago: .5, minutes: 1 });
      await keepWhatBrought(again, "maker_page", "tablet");
    }
    expect(await deeper()).toMatchObject({
      since: null,
      sources: [{ key: "feed", share: 58 }, { key: "search", share: 42 }],
      // 4 on a computer stay out of the whole too.
      devices: [{ key: "phone", share: 100 }, { key: "computer", share: few }],
      // 3 and 6 are too few each, and together too.
      places: [{ key: "US", share: 100 }, { key: "other", share: few }],
      feed: { shown: 25, watched: 12, played: 12, stayed: 12, ofWatched: 100, ofPlayed: 100 },
      clips: [{ shape: "wide", n: 1, shown: 12, tapped: null, best: false }, { shape: "upright", n: 1, shown: 13, tapped: 92, best: true }, { shape: "upright", n: 2, shown: few, tapped: null, best: false }],
    });
    expect((await deeper("all")).feed.shown).toBe(26);
    expect(await numbers(slug, makerUserId, "7d", { clock })).not.toHaveProperty("deeper");
  });
}, 30_000);

it("compares with games that share a kind only when there are enough of them", async () => {
  await request(async () => {
    const others = await db.game.findMany({ where: { state: "live", makerUserId: { not: makerUserId }, livePullId: { not: null }, playSessions: { none: {} } }, select: { id: true, livePullId: true } });
    await db.game.updateMany({ data: { genres: [] } });
    await db.game.update({ where: { id: gameId }, data: { genres: ["puzzle"] } });
    expect(others.length).toBeGreaterThanOrEqual(5);
    const add = async (from: number, to: number) => {
      for (const { id, livePullId } of others.slice(from, to)) {
        await db.game.update({ where: { id }, data: { genres: ["puzzle", "racing"] } });
        for (let i = 0; i < 9; i++) {
          const userId = await person(), game = { gameId: id, pullId: livePullId! };
          await play(userId, { game, ago: 5, minutes: 0 });
          if (i < 3) await play(userId, { game, ago: 4, minutes: 0 });
        }
      }
    };
    await add(0, 4);
    expect(await gamesLike(gameId, clock)).toBeNull();
    await add(4, 5);
    // 3 in 9 is 33 in 100, said to the nearest 5.
    expect(await gamesLike(gameId, clock)).toBe(35);
  });
}, 30_000);

it("goes with the account, and the play and everybody else's stay", async () => {
  await request(async () => {
    const [leaver, other] = [await person(), await person()], ids = [await play(leaver), await play(other)];
    for (const id of ids) await keepWhatBrought(id, "feed", "phone");
    const before = await db.playCame.count(), later = new TestClock(clock.now().toString());
    await requestDeletion({ prisma: db, clock: later }, leaver);
    later.advance(15 * DAY_MS);
    expect(await purgeDueAccounts({ prisma: db, clock: later, files: new MemoryFileStore(), secret: "test-secret-that-is-long-enough", money: leavers(false, later, db) })).toBe(1);
    expect(await db.playCame.findMany({ where: { sessionId: { in: ids } } })).toEqual([{ sessionId: ids[1]!, source: "feed", device: "phone" }]);
    expect(await db.playCame.count()).toBe(before - 1);
    expect(await db.playSession.count({ where: { id: { in: ids } } })).toBe(2);
  });
});
