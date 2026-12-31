import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { POST } from "../../../src/routes/api/make/[game]/playtesters/invite/+server.ts";
import * as api from "../../../src/routes/api/make/[game]/playtesters/+server.ts";
import { gamePage, setPlaytestAsking } from "../../../src/features/games/games.ts";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import { playRepository } from "../../../src/features/play/repository.ts";
import { recordBeat, startPlay } from "../../../src/features/play/sessions.ts";
import { inviteFriend, playtests, playtestsOf, showOf } from "../../../src/features/playtest/playtest.ts";
import { load as room } from "../../../src/routes/make/[game]/playtesters/+page.server.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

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
}, 60000);
afterAll(async () => {
  await database?.stop();
});

const clock = new TestClock("2026-12-18T16:00:00Z");
const now = new Date(clock.epochMs());
const player = {
  userId: "seed-member-three",
  ageBand: "adult",
  ageVerified: true,
  isMember: true,
  isStaff: false,
} as const;
const maker = "seed-maker-pixel",
  slug = "test-soon",
  gameId = "seed-game-soon";
const where = { gameId, userId: player.userId };
const tests = (opensAt: Date | null = null) => playtests({ opensAt }, undefined, now);

async function link(rotate = false) {
  const result = await tests().manage(slug, maker, { link: rotate ? "new" : "get" });
  if (!("token" in result)) throw new Error();
  return result.token;
}

it("only the owner can read or change a game, even with a valid row ID from another game", async () => {
  await request(async () => {
    const url = new URL("https://ruken.test/api/make/test-soon/playtesters");
    const id = (await tests().pageFor(slug, maker)).waiting[0]!.id;
    for (const [method, handler] of Object.entries(api)) {
      const response = await handler({
        url,
        locals: { root: { opensAt: null }, viewer: player },
        params: { game: slug },
        request: new Request(url, {
          method,
          headers: { origin: url.origin },
          body: method === "GET" ? undefined : JSON.stringify({ asking: false, action: "yes", id }),
        }),
      } as never);
      expect(response.status).toBe(404);
    }
    // Another game of theirs that can be playtested.
    await database.prisma.game.update({ where: { id: GAMES[0].id }, data: { releasedAt: new Date(+now + 1) } });
    await tests().manage(GAMES[0].slug, maker, { id, action: "yes" });
    const room = await tests().pageFor(slug, maker);
    expect(room.waiting[0]?.id).toBe(id);
    expect(Object.keys(room.waiting[0]!).sort()).toEqual(["at", "id", "name", "photo"]);
  });
});

it("each press from every state with asking off and on, including taking back a no and leaving", async () => {
  await request(async () => {
    const db = database.prisma;
    const old = await link(),
      current = await link(true);
    expect(await link()).toBe(current);
    expect(current).not.toBe(old);
    expect(current).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const actions = ["ask", "withdraw", "yes", "no", "stop", "leave", "link", "old"] as const;
    for (const on of [false, true]) {
      await setPlaytestAsking(gameId, on);
      const table = {
        none: [on ? "asked" : "none", "none", "none", "none", "none", "none", "in", "none"],
        asked: ["asked", "none", "in", "declined", "asked", "asked", "in", "asked"],
        declined: ["declined", "back", "declined", "declined", "declined", "declined", "declined", "declined"],
        back: [on ? "declined" : "back", "back", "back", "back", "back", "back", "back", "back"],
        in: ["in", "in", "in", "in", "removed", "none", "in", "in"],
        removed: actions.map(() => "removed"),
      };
      const looks = {
        none: on ? "ask" : "none",
        back: on ? "ask" : "none",
        in: "play",
        removed: "none",
        asked: "asked",
        declined: "declined",
      } as const;
      for (const state of Object.keys(table) as (keyof typeof table)[]) {
        for (const [index, action] of actions.entries()) {
          await db.playtester.deleteMany({ where });
          const row =
            state === "none"
              ? null
              : await db.playtester.create({
                  data: {
                    ...where,
                    via: "ask",
                    state: state === "back" ? "declined" : state,
                    askedAt: now,
                    takenBackAt: state === "back" ? now : null,
                    decidedAt: state === "asked" ? null : now,
                  },
                });
          if (!index) {
            const badge = on && state !== "in" && state !== "removed";
            expect(await tests().viewOf(slug, player)).toEqual({ action: looks[state], badge });
            expect((await tests().playtestBadgesForViewer([gameId], player)).has(gameId)).toBe(badge);
          }
          if (action === "link" || action === "old")
            expect(await tests().openLink(action === "link" ? current : old, player)).toBe(slug);
          else if (action === "yes" || action === "no" || action === "stop")
            await tests().manage(slug, maker, { id: row?.id ?? "missing", action });
          else await tests().change(slug, player, action);
          const after = await db.playtester.findFirst({ where });
          expect(after?.takenBackAt ? "back" : (after?.state ?? "none"), [on, state, action].join(" ")).toBe(
            table[state][index]!,
          );
          if (table[state][index] === state) expect(after).toEqual(row);
        }
      }
    }
    await db.playtester.deleteMany({ where });
    await tests().openLink(current, { ...player, userId: maker });
    expect(await db.playtester.count({ where: { gameId, userId: maker } })).toBe(0);
    expect(await db.playtester.count({ where: { userId: player.userId } })).toBe(0);
  });
}, 60000);

it("restricts the badge, ask, link and play together and keeps rows at the opening instant", async () => {
  await request(async () => {
    const db = database.prisma;
    const token = await link();
    const game = GAMES[0];
    await setPlaytestAsking(game.id, true);
    // One with no day of its own comes out when Ruken opens.
    await db.game.update({ where: { id: game.id }, data: { releasedAt: null } });
    for (const [ageRating, ageBand] of [
      ["age_16", "under16"],
      ["age_18", "under16"],
      ["age_18", "under18"],
    ] as const) {
      const viewer = { ...player, ageBand };
      await db.game.update({
        where: { id: gameId },
        data: { ageRating, playtestAsking: true, contentMarks: ageRating === "age_18" ? ["sex_or_nudity"] : [] },
      });
      const ids = [gameId, game.id];
      expect(await tests().playtestBadgesForViewer(ids, viewer)).toEqual(new Set([game.id]));
      expect((await tests().playtestBadgesForViewer(ids, null)).has(gameId)).toBe(ageRating === "age_16");
      expect(await tests().change(slug, viewer, "ask")).toBeNull();
      await tests().openLink(token, viewer);
      expect(await db.playtester.count({ where })).toBe(0);
      expect(await tests().viewOf(slug, { ...viewer, userId: "seed-member-two" })).toEqual({
        badge: false,
        action: "none",
      });
      expect(await tests(now).viewOf(slug, player)).toEqual({ badge: true, action: "ask" });
    }
    await tests(now).openLink(token, player);
    expect(await tests(now).viewOf(slug, player)).toMatchObject({ action: "play" });
    expect(await db.playtester.count({ where: { userId: player.userId } })).toBe(1);
    await db.game.update({ where: { id: gameId }, data: { releasedAt: null } });
    expect((await tests(new Date(+now + 1)).viewOf(slug, player)).action).toBe("play");
    expect((await tests(now).viewOf(slug, player)).action).toBe("none");
    expect(await tests(now).playtestBadgesForViewer([game.id, gameId], null)).toEqual(new Set());
    expect(await tests(now).change(slug, player, "leave")).toBeNull();
    expect(await db.playtester.count({ where })).toBe(1);
  });
});

it("ends a playtest the moment its game comes out, whether or not Ruken is open", async () => {
  await request(async () => {
    const db = database.prisma,
      waits = "seed-member-two",
      old = new Date(+now - 1000);
    await db.game.update({
      where: { id: gameId },
      data: { ageRating: "age_12", contentMarks: [], playtestAsking: true, releasedAt: new Date(+now + 1) },
    });
    await db.playtester.deleteMany({ where: { gameId } });
    await db.playtester.createMany({
      data: [
        { ...where, state: "in", via: "ask", askedAt: old, decidedAt: old },
        { gameId, userId: waits, state: "asked", via: "ask", askedAt: old },
      ],
    });
    const token = await link(),
      before = await db.playtester.findMany({ where: { gameId }, orderBy: { id: "asc" } });
    const asker = before.find(row => row.userId === waits)!.id,
      late = { ...player, userId: "seed-member-one" };
    expect(await tests().viewOf(slug, player)).toMatchObject({ action: "play" });

    await db.game.update({ where: { id: gameId }, data: { releasedAt: now } });
    for (const opensAt of [null, new Date(+now + 1000), now]) {
      const service = tests(opensAt);
      for (const viewer of [null, player, late, { ...player, userId: maker }])
        expect(await service.viewOf(slug, viewer)).toEqual({ badge: false, action: "none" });
      expect(await service.playtestBadgesForViewer([gameId], null)).toEqual(new Set());
      expect((await playtestsOf(player, opensAt, now)).some(game => game.slug === slug)).toBe(false);
      // Nobody asks, and nobody is let in, by a yes or by a link that still leads to the game.
      expect(await service.change(slug, late, "ask")).toBeNull();
      expect(await service.openLink(token, late)).toBe(slug);
      for (const action of [{ id: asker, action: "yes" }, { asking: true }, { link: "new" }] as const)
        await expect(service.manage(slug, maker, action)).rejects.toMatchObject({ status: 404 });
      await expect(service.inviteRoom(slug, maker)).rejects.toMatchObject({ status: 404 });
    }
    const friend = (await db.makerPage.findUniqueOrThrow({ where: { userId: player.userId } })).handle!;
    expect(await inviteFriend(maker, crypto.randomUUID(), slug, friend, null, clock)).toBe(404);
    expect(await db.playtester.findMany({ where: { gameId }, orderBy: { id: "asc" } })).toEqual(before);

    // The maker's old address of the room leads to the game's own, and nobody else learns the game is theirs.
    await db.game.update({ where: { id: gameId }, data: { releasedAt: new Date("2020-01-01") } });
    const open = (viewer: object) =>
      room({
        params: { game: slug },
        url: new URL("https://ruken.test/make/x"),
        request: new Request("https://ruken.test/make/x"),
        setHeaders() {},
        locals: { viewer, root: { opensAt: null } },
      } as never);
    await expect(open({ ...player, userId: maker })).rejects.toMatchObject({ status: 303, location: "/make/" + slug });
    await expect(open(player)).rejects.toMatchObject({ status: 404 });
    await db.game.update({ where: { id: gameId }, data: { releasedAt: new Date("2027-06-01") } });
  });
});

it("even a member's playtest session with an attentive beat earns no pay or weekly count", async () => {
  await request(async () => {
    const game = GAMES[0];
    await database.prisma.game.update({ where: { id: game.id }, data: { showsPlayerCount: true } });
    const repository = playRepository();
    const play = await startPlay(
      {
        clock,
        repository,
        siteOrigin: "https://app.test",
        passSecret: "test",
        address: host => "https://" + host + ".games.test",
        rateLimiter: { hit: async () => ({ allowed: true }) },
      },
      { slug: game.slug, viewer: { ...player, isPlaytester: true }, clientAddress: "127.0.0.1" },
    );
    if ("refused" in play) throw new Error(play.refused);
    const { id, token } = play.session;
    expect(await database.prisma.playSession.findUnique({ where: { id } })).toMatchObject({ basis: "playtest" });
    expect(await recordBeat(repository, clock, { sessionId: id, token, attentive: true })).toBe("recorded");
    const feed = feedRepository(clock);
    expect(await feed.memberBeatsByGame(new Date(+now - 1), now)).toEqual(new Map());
    expect(await feed.playDays(new Date(+now - 1), now, [game.id])).toEqual([]);
    expect(await gamePage(game.slug, null, clock)).toMatchObject({ week: "Fewer than 10" });

    // Reach the public count threshold so an incorrectly counted playtester would show as 11.
    const db = database.prisma;
    const members = Array.from({ length: 10 }, (_, i) => "test-week-" + i);
    await db.user.createMany({ data: members.map(id => ({ id, name: id, email: id + "@test.invalid" })) });
    const passes = members.map((userId, i) => ({
      id: String(i).repeat(22),
      gameId: game.id,
      pullId: game.pullId,
      userId,
    }));
    await db.playPass.createMany({
      data: passes.map(pass => ({ ...pass, madeAt: now, expiresAt: new Date(+now + 60000) })),
    });
    await db.playSession.createMany({
      data: passes.map(pass => ({
        ...pass,
        passId: pass.id,
        startedAt: now,
        basis: "member" as const,
        tokenHash: "a".repeat(64),
      })),
    });
    expect(await gamePage(game.slug, null, clock)).toMatchObject({ week: 10 });
  });
});

it("only mutual friends can be invited and an existing pass keeps its source and date", async () => {
  await request(async () => {
    const db = database.prisma;
    const handle = "test-player-three";
    const service = tests();
    const url = new URL("https://ruken.test/api/make/test-soon/playtesters/invite");
    async function invite(to: string, key = crypto.randomUUID(), userId = maker) {
      const headers = { origin: url.origin, "content-type": "application/json", "Idempotency-Key": key };
      const request = new Request(url, { method: "POST", headers, body: JSON.stringify({ to }) });
      const locals = { viewer: { userId }, root: { opensAt: null } };
      const response = await POST({ url, request, locals, params: { game: slug } } as never);
      expect(response.headers.get("cache-control")).toBe("no-store");
      return response;
    }
    expect((await invite(handle, crypto.randomUUID(), player.userId)).status).toBe(404);
    for (const name of [handle, "test-pixel", "unknown-player"]) expect((await invite(name)).status).toBe(403);
    await db.makerFollow.createMany({
      data: [
        { followerId: maker, makerId: player.userId, followedAt: now },
        { followerId: player.userId, makerId: maker, followedAt: now },
      ],
    });
    await db.game.update({ where: { id: gameId }, data: { ageRating: "age_18", contentMarks: ["sex_or_nudity"] } });
    const row = () => db.playtester.findFirstOrThrow({ where });
    for (const state of [null, "asked", "declined", "removed"] as const) {
      await db.playtester.deleteMany({ where });
      if (state) await db.playtester.create({ data: { ...where, via: "ask", state, askedAt: now } });
      const response = await invite(handle);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ invited: true });
      expect(await row()).toMatchObject({ state: "in", via: "invite", decidedAt: expect.any(Date) });
    }
    expect((await playtestsOf(player, null, now)).some(game => game.slug === slug)).toBe(true);
    expect((await playtestsOf({ ...player, ageBand: "under18" }, null, now)).some(game => game.slug === slug)).toBe(
      false,
    );
    expect((await service.inviteRoom(slug, maker)).friends.find(friend => friend.handle === handle)).toEqual({
      handle,
      name: "Test Player Three",
      photoKey: null,
      invited: true,
    });
    await db.playtester.updateMany({ where, data: { via: "link", decidedAt: new Date(+now - 1000) } });
    const before = await row();
    const key = crypto.randomUUID();
    expect((await invite(handle, key)).status).toBe(200);
    expect(await row()).toEqual(before);
    await db.rateLimit.update({ where: { key: "api:actions:" + maker }, data: { count: 300 } });
    const limited = await invite(handle);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    const replay = await invite(handle, key);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ invited: true });
    expect((await invite("unknown-player", key)).status).toBe(409);
    expect(await row()).toEqual(before);
  });
});

it("takes back a no and a stop, but never someone who took back their ask or was let in since", async () => {
  await request(async () => {
    const db = database.prisma,
      early = new Date(+now - 1000);
    const put = async (data: object) => {
      await db.playtester.deleteMany({ where });
      return db.playtester.create({
        data: { ...where, via: "ask", state: "asked", askedAt: early, ...data },
      });
    };
    const press = (id: string, action: "no" | "stop" | "undo") => tests().manage(slug, maker, { id, action });
    const asked = await put({});
    await press(asked.id, "no");
    expect((await db.playtester.findFirstOrThrow({ where })).state).toBe("declined");
    await press(asked.id, "undo");
    expect(await db.playtester.findFirstOrThrow({ where })).toEqual(asked);

    const playing = await put({ state: "in", decidedAt: early, noticeAt: early });
    await press(playing.id, "stop");
    expect((await db.playtester.findFirstOrThrow({ where })).state).toBe("removed");
    await press(playing.id, "undo");
    expect(await db.playtester.findFirstOrThrow({ where })).toEqual(playing);

    for (const data of [
      { state: "declined", decidedAt: early, takenBackAt: early },
      { state: "in", decidedAt: early },
      {},
    ]) {
      const row = await put(data);
      await press(row.id, "undo");
      expect(await db.playtester.findFirstOrThrow({ where })).toEqual(row);
    }
    // Nobody else's game can be reached by the row's id.
    const row = await put({ state: "declined", decidedAt: early });
    await db.game.update({ where: { id: GAMES[0].id }, data: { releasedAt: new Date(+now + 1000) } });
    await tests().manage(GAMES[0].slug, maker, { id: row.id, action: "undo" });
    expect(await db.playtester.findFirstOrThrow({ where })).toEqual(row);
    await db.playtester.deleteMany({ where });
  });
});

it("shows a maker the newest first and more when asked, with photos of adults only", async () => {
  await request(async () => {
    const db = database.prisma;
    await db.playtester.deleteMany({ where: { gameId } });
    const people = Array.from({ length: 5 }, (_, n) => "test-many-" + n);
    for (const [n, id] of people.entries())
      await db.user.create({
        data: {
          id,
          name: id,
          email: id + "@test.invalid",
          adultOn: new Date(n === 4 ? "2030-01-01" : "2000-01-01"),
          makerPage: {
            create: { handle: id, name: id, listed: true, photoKey: "photos/5eed10000000000" + n + ".jpg" },
          },
        } as never,
      });
    await db.playtester.createMany({
      data: people.flatMap((userId, n) => ({
        gameId,
        userId,
        state: n < 3 ? ("asked" as const) : ("in" as const),
        via: "ask" as const,
        askedAt: new Date(+now + n),
        decidedAt: n < 3 ? null : new Date(+now + n),
      })),
    });
    const names = (list: { name: string | null }[]) => list.map(({ name }) => name);
    const few = await tests().pageFor(slug, maker, maker, 2);
    expect([names(few.waiting), few.more]).toEqual([["test-many-2", "test-many-1"], { waiting: true, playing: false }]);
    expect(names(few.playing)).toEqual(["test-many-4", "test-many-3"]);
    expect(few.playing.map(({ photo }) => !!photo)).toEqual([false, true]);
    const all = await tests().pageFor(slug, maker);
    expect([names(all.waiting).length, all.more]).toEqual([3, { waiting: false, playing: false }]);
    expect(await tests().waitingOf({ id: gameId, makerUserId: maker }, maker)).toBe(3);
    expect(showOf(new URL("https://ruken.test/?show=100"))).toBe(100);
    for (const [asked, given] of [
      ["", 50],
      ["-4", 50],
      ["1e9", 1000],
      ["x", 50],
    ] as const)
      expect(showOf(new URL("https://ruken.test/?show=" + asked))).toBe(given);
  });
});

it("never shows a maker an ask from someone apart from them, and their link lets nobody apart in", async () => {
  await request(async () => {
    const db = database.prisma,
      token = await link();
    for (const [userId, otherId] of [
      [maker, "test-many-0"],
      ["test-many-0", maker],
    ] as const) {
      await db.personLimit.create({ data: { userId, otherId, kind: "block", madeAt: now } });
      expect((await tests().pageFor(slug, maker)).waiting.map(({ name }) => name)).toEqual([
        "test-many-2",
        "test-many-1",
      ]);
      expect(await tests().waitingOf({ id: gameId, makerUserId: maker }, maker)).toBe(2);
      expect(await tests().findPerson(slug, maker, "test-many-0", "asked")).toBeNull();
      // They aren't told: the link leads to the game as ever.
      expect(await tests().openLink(token, { ...player, userId: "test-many-0" })).toBe(slug);
      expect((await db.playtester.findFirstOrThrow({ where: { gameId, userId: "test-many-0" } })).state).toBe("asked");
      await db.personLimit.deleteMany({ where: { userId, otherId } });
    }
    expect(await tests().findPerson(slug, maker, "test-many-0", "asked")).toBeString();
    expect(await tests().findPerson(slug, maker, "test-many-0", "in")).toBeNull();
  });
});

it("keeps a playtest in the library once the maker says yes to an ask", async () => {
  await request(async () => {
    await database.prisma.playtester.deleteMany({ where });
    await tests().change(slug, player, "ask");
    const mine = async () => (await playtestsOf(player, null, now)).find(game => game.slug === slug)?.invited;
    expect(await mine()).toBe(false);
    const { id } = await database.prisma.playtester.findFirstOrThrow({ where });
    await tests().manage(slug, maker, { id, action: "yes" });
    expect(await mine()).toBe(true);
  });
});
