import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { GAMES, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { gamePage } from "../../../src/features/games/games.ts";
import { COVERED_SINCE, REPORTS_A_MINUTE, takeReport } from "../../../src/features/kit/kit.ts";
import { PLAY_SESSION_LIFE_MS, type PlayBasis } from "../../../src/features/play/play.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST } from "../../../src/routes/api/play/report/+server.ts";
import { load as pageOfGame } from "../../../src/routes/g/[slug]/+layout.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { beginPlay, token } from "./begin-play.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const request = (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const { id: gameId, slug, pullId } = GAMES[0],
  other = GAMES[1];
const [one, two] = [MEMBERS[0].id, MEMBERS[1].id];
const FIRST = "First light";
const START = "2030-01-01T00:00:00Z";
let clock: TestClock;
const award = (code: string) =>
  database.prisma.gameAchievement.findUniqueOrThrow({ where: { gameId_code: { gameId, code } } });
const kept = () => database.prisma.playerAchievement.findMany({ select: { userId: true, achievementId: true } });

beforeEach(async () => {
  clock = new TestClock(START);
  await database.prisma.playerAchievement.deleteMany();
});

const play = (userId: string, basis: PlayBasis = "member") =>
  beginPlay(database.prisma, { userId, gameId, pullId }, basis, new Date(START));
const report = (userId: string, session: string, code = "first", said = token) =>
  takeReport({ userId, events: false }, { kind: "achievement", session, token: said, code }, clock);

it("keeps an achievement once for the person playing, in the game they play", async () => {
  await request(async () => {
    const session = await play(one),
      { id } = await award("first");
    expect(await report(one, session)).toEqual({ title: FIRST, percent: null });
    expect(await report(one, session)).toBe(204);
    // The next play of the same person, and two reports at once.
    expect(await report(one, await play(one))).toBe(204);
    const twice = await play(two);
    expect((await Promise.all([report(two, twice), report(two, twice)])).filter(answer => answer === 204)).toHaveLength(
      1,
    );
    expect((await kept()).sort((a, b) => a.userId.localeCompare(b.userId))).toEqual(
      [one, two].sort((a, b) => a.localeCompare(b)).map(userId => ({ userId, achievementId: id })),
    );
  });
});

it("writes nothing for another person's play, a wrong token or a play that ended", async () => {
  await request(async () => {
    const session = await play(one);
    expect(await report(two, session)).toBe(404);
    expect(await report(one, session, "first", "wrong")).toBe(404);
    expect(await report(one, "nobody-s-play")).toBe(404);
    clock.advance(PLAY_SESSION_LIFE_MS + 1);
    expect(await report(one, session)).toBe(410);
    expect(await kept()).toEqual([]);
  });
});

it("answers a code the maker never listed, another game's and a retired one like one that is kept", async () => {
  await request(async () => {
    const db = database.prisma,
      session = await play(one);
    const elsewhere = await db.gameAchievement.create({
      data: { gameId: other.id, code: "only-there", title: "Elsewhere", description: "x", position: 9 },
    });
    await db.gameAchievement.update({ where: { id: (await award("five")).id }, data: { retired: true } });
    try {
      for (const code of ["never-listed", elsewhere.code, "five"])
        expect(await report(one, session, code), code).toBe(204);
      expect(await kept()).toEqual([]);
    } finally {
      await db.gameAchievement.delete({ where: { id: elsewhere.id } });
      await db.gameAchievement.update({ where: { id: (await award("five")).id }, data: { retired: false } });
    }
  });
});

it("shows the note in a test play and keeps nothing", async () => {
  await request(async () => {
    for (const basis of ["own_game", "staff", "playtest"] as const) {
      const session = await play(one, basis);
      expect(await report(one, session), basis).toEqual({ title: FIRST, percent: null });
    }
    expect(await kept()).toEqual([]);
    expect(await report(one, await play(one, "free_game"))).toEqual({ title: FIRST, percent: null });
    expect(await kept()).toHaveLength(1);
  });
});

it("takes 60 a minute from one play and counts another play apart", async () => {
  await request(async () => {
    const session = await play(one);
    for (let i = 0; i < REPORTS_A_MINUTE.max; i++) expect(await report(one, session, "never-listed")).toBe(204);
    expect(await report(one, session)).toEqual({ limited: 60 });
    expect(await kept()).toEqual([]);
    expect(await report(one, await play(one))).toMatchObject({ title: FIRST });
    clock.advance(60_000);
    expect(await report(one, session)).toBe(204);
  });
});

it("says how rare it is from the 50th player on, once ten have it, with no test play among them", async () => {
  await request(async () => {
    const db = database.prisma;
    // The seed's own players of this game count too.
    const before = await db.playSession.findMany({
      where: { gameId, basis: { in: ["member", "free_game"] } },
      distinct: ["userId"],
      select: { userId: true },
    });
    const people = Array.from({ length: 53 - before.length }, (_, i) => "rare-" + i);
    await db.user.createMany({
      data: people.map(id => ({ id, name: id, email: id + "@test.ruken.invalid", adultOn: new Date("2000-01-01") })),
    });
    const [maker, staff, tester, fiftieth, ...players] = people as [string, string, string, string, ...string[]];
    for (const id of players) await play(id);
    await play(maker, "own_game");
    await play(staff, "staff");
    await play(tester, "playtest");

    // 49 players and three test plays.
    expect(await report(players[0]!, await play(players[0]!))).toEqual({ title: FIRST, percent: null });
    expect(await report(fiftieth, await play(fiftieth))).toEqual({ title: FIRST, percent: "few" });
    const shown = async () => {
      const page = await gamePage(slug, null);
      if (page.state !== "ready") throw new Error("Missing game");
      return page.achievements.find(row => row.title === FIRST)?.percent;
    };
    expect(await shown()).toBe("few");
    const { id: achievementId } = await award("first"),
      earnedAt = new Date(clock.epochMs());
    await db.playerAchievement.createMany({
      data: players.slice(1, 8).map(userId => ({ achievementId, userId, earnedAt })),
    });
    expect(await shown()).toBe("few");
    expect(await report(players[8]!, await play(players[8]!))).toEqual({ title: FIRST, percent: 20 });
    // What a test play is told is the players' number, and it moves nothing.
    expect(await report(maker, await play(maker, "own_game"))).toEqual({ title: FIRST, percent: 20 });
    expect(await shown()).toBe(20);
  });
}, 30_000);

it("shows no achievement on a game's page in production until Privacy covers them", async () => {
  await request(async () => {
    expect(await report(one, await play(one))).toMatchObject({ title: FIRST });
    const shown = async (production: boolean) => {
      const { game } = (await pageOfGame({
        locals: {
          viewer: { userId: one, ageBand: "adult" },
          root: { auth: { production }, translator: { name: "off" } },
        },
        params: { slug },
        depends() {},
        cookies: { get: () => undefined },
        request: new Request("https://app.test/g/" + slug),
        setHeaders() {},
        parent: async () => ({ languages: ["en"] }),
        url: new URL("https://app.test/g/" + slug),
      } as never)) as { game: Awaited<ReturnType<typeof gamePage>> };
      if (game.state !== "ready") throw new Error("Missing game");
      return game.achievements.map(({ title, earned }) => ({ title, earned }));
    };
    expect(await shown(false)).toContainEqual({ title: FIRST, earned: true });
    if (COVERED_SINCE === null) expect(await shown(true)).toEqual([]);
  });
});

it("tells the page the name and the number and nothing else", async () => {
  await request(async () => {
    const session = await play(two),
      url = new URL("https://app.test/api/play/report");
    const post = (userId: string) =>
      POST({
        url,
        locals: { viewer: { userId }, consent: { analytics: false, day: null }, root: { auth: { production: false } } },
        request: new Request(url, {
          method: "POST",
          headers: { origin: url.origin, "content-type": "application/json" },
          body: JSON.stringify({ session, token, kind: "achievement", code: "first" }),
        }),
      } as never);
    expect((await post(one)).status).toBe(404);
    const first = await post(two);
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("private, no-store");
    expect(Object.keys(await first.json()).sort()).toEqual(["percent", "title"]);
    expect((await post(two)).status).toBe(204);
  });
});
