import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, MAKERS, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import {
  actionRepository,
  chipsOf,
  fingerprint,
  followedAmong,
  followedMakerIds,
  friendLikesOf,
  gameActions,
  markedGames,
  marksOf,
  pageActions,
  receipted,
  sweepCommands,
  undoCommand,
  wishlist,
  wishlistOf,
} from "../../../src/features/actions/actions.ts";
import { playerNumbers } from "../../../src/features/games/repository.ts";
import { playedBy, playedSecondsOf } from "../../../src/features/play/play.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { call, key, writes } from "./handlers.ts";

let database: TestDatabase;
const db = () => database.prisma;
const handle = databasePerRequest(db, () => {});
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const one = MEMBERS[0].id,
  two = MEMBERS[1].id,
  teen = MEMBERS[2].id;
const pixel = MAKERS[0].id;
const { id: gameId, slug, pullId } = GAMES[0];
const viewer = { userId: two, ageBand: "adult" } as const;
const clock = new TestClock("2026-12-19T12:00:00Z");

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(db() as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("does a change again when Postgres ended it to free another, and keeps it once", async () => {
  let tries = 0;
  const [here, there] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
  const lock = (tx: Pick<PrismaClient, "$executeRaw">, id: number) =>
    tx.$executeRaw`SELECT pg_advisory_xact_lock(918273, ${id}::int)`;
  // The other one waits a long time before it looks for a deadlock, so it is always the change that is ended.
  const other = db().$transaction(
    async tx => {
      await tx.$executeRaw`SET LOCAL deadlock_timeout = '20s'`;
      await lock(tx as never, 2);
      there.resolve();
      await here.promise;
      await lock(tx as never, 1);
    },
    { timeout: 20_000 },
  );
  await inside(async () => {
    const answer = await receipted(
      { userId: two, id: key(), kind: "save", fingerprint: "a".repeat(64) },
      async tx => {
        tries += 1;
        await lock(tx as never, 1);
        here.resolve();
        await there.promise;
        await lock(tx as never, 2);
        return { result: { saved: true } };
      },
      clock,
    );
    expect(answer).toEqual({ result: { saved: true } });
  });
  await other;
  expect(tries).toBe(2);
}, 30_000);

it("shows only an active listed maker’s handle and identifies the game owner", () =>
  inside(async () => {
    const handle = MAKERS[0].handle;
    expect(await pageActions(slug, { userId: pixel, ageBand: "adult" })).toMatchObject({ own: true, handle });
    expect(await pageActions(slug, { userId: two, ageBand: "adult" })).toMatchObject({ own: false, handle });
    expect(await pageActions(slug, undefined)).toEqual({
      own: false,
      handle,
      following: false,
      updates: false,
      wishlisted: false,
      reposted: false,
    });
    const listed = (listed: boolean) => db().makerPage.update({ where: { userId: pixel }, data: { listed } });
    try {
      await listed(false);
      expect(await pageActions(slug, { userId: two, ageBand: "adult" })).toMatchObject({ own: false, handle: null });
      await listed(true);
      await db().user.update({ where: { id: pixel }, data: { status: "pending_deletion" } });
      expect(await pageActions(slug, undefined)).toMatchObject({ own: false, handle: null });
    } finally {
      await listed(true);
      await db().user.update({ where: { id: pixel }, data: { status: "active" } });
    }
  }));

it("races one id, replays the winning answer, isolates callers and never stores input text", () =>
  inside(async () => {
    const id = key();
    // Both callers must reach the insert path, even if one database connection is slower to open.
    const both = Promise.withResolvers<void>();
    let arrivals = 0;
    const limit = async () => {
      if (++arrivals === 2) both.resolve();
      await both.promise;
      return { allowed: true } as const;
    };
    const input = {
      userId: one,
      id,
      kind: "review",
      limit,
      fingerprint: await fingerprint("review", { text: "private words" }),
    };
    let calls = 0;
    const save = () => receipted(input, async () => ({ result: { count: ++calls } }), clock);
    expect(await Promise.all([save(), save()])).toEqual([{ result: { count: 1 } }, { result: { count: 1 } }]);
    expect(calls).toBe(1);
    expect(await receipted({ ...input, fingerprint: "a".repeat(64) }, async () => 404)).toBe(409);
    expect(await receipted({ ...input, userId: two }, async () => ({ result: { count: 2 } }))).toEqual({
      result: { count: 2 },
    });
    const receipts = await db().commandReceipt.findMany({ where: { id } });
    expect(receipts).toHaveLength(2);
    expect(JSON.stringify(receipts)).not.toContain("private words");
    expect(await undoCommand({ ...viewer, userId: one }, id)).toBe(404);
  }));

it("rolls the effect and reservation back on errors and refusals, then allows the retry", () =>
  inside(async () => {
    const userId = await createUser(db());
    const input = { userId, id: key(), kind: "save", fingerprint: "a".repeat(64) };
    for (const failure of ["throw", "refuse", "text"]) {
      const run = receipted(input, async tx => {
        await tx.gameFollow.create({ data: { userId, gameId, followedAt: new Date(1) } });
        if (failure === "throw") throw new Error("stop");
        if (failure === "refuse") return 403;
        return { result: { name: "player" } };
      });
      if (failure === "refuse") expect(await run).toBe(403);
      else await expect(run).rejects.toThrow();
      expect(await db().gameFollow.count({ where: { userId } })).toBe(0);
      expect(await db().commandReceipt.count({ where: { userId } })).toBe(0);
    }
    expect(await receipted(input, async () => ({ result: { on: true } }))).toEqual({ result: { on: true } });
  }));

it("sets each mark, lists only visible games and returns friends' likes only", () =>
  inside(async () => {
    for (const kind of ["like", "save", "repost"] as const) {
      const params = { kind };
      const id = key();
      expect(await (await call("mark", 200, { params, id })).json()).toEqual({ on: true, count: 1 });
      await call("mark", 409, { params, id, body: { on: false } });
      expect((await markedGames(viewer, kind))[0]?.game.id).toBe(gameId);
      expect((await friendLikesOf(one, [gameId])).has(gameId)).toBe(kind === "like");
      expect((await marksOf(two, [GAMES[0]])).get(gameId)?.[`${kind}s`]).toBe(1);
      expect(await (await call("mark", 200, { params, body: { on: false } })).json()).toEqual({ on: false, count: 0 });
      expect(await (await call("mark", 200, { params, id })).json()).toEqual({ on: true, count: 1 });
      expect(await markedGames(viewer, kind)).toEqual([]);
    }
    await call("mark", 200, { userId: pixel });
    await call("mark", 200, { params: { slug: "test-soon" } });
    await call("mark", 404, { params: { slug: "test-night" }, ageBand: "under16" });
    await call("mark", 404, { params: { slug: "test-draft" } });
    await call("mark", 200, { userId: teen });
    expect((await friendLikesOf(two, [gameId], clock)).get(gameId)?.faces).toEqual([
      { name: MEMBERS[2].name, photoKey: null },
    ]);
    await db().user.update({ where: { id: teen }, data: { status: "pending_deletion" } });
    expect(await friendLikesOf(two, [gameId])).toEqual(new Map());
    await db().user.update({ where: { id: teen }, data: { status: "active" } });
  }));

it("follows games and listed makers independently and forbids self follows", () =>
  inside(async () => {
    await call("game", 403, { userId: pixel });
    await call("maker", 403, { userId: pixel });
    await call("maker", 404, { params: { handle: MAKERS[1].handle } });
    await call("maker", 200);
    await call("game", 200);
    expect((await gameActions(two, gameId)).following).toBe(true);
    expect(await followedAmong(two, [pixel])).toEqual(new Set([pixel]));
    expect(await followedMakerIds(two)).toContain(pixel);
    for (const name of ["game", "maker"] as const) await call(name, 200, { body: { on: false } });
    expect((await gameActions(two, gameId)).following).toBe(false);
    expect(await followedMakerIds(two)).not.toContain(pixel);
  }));

it("allows maker and playtester wishlists, counts only the latter in Studio and handles release exactly", () =>
  inside(async () => {
    const now = new TestClock("2027-06-01T16:59:59.999Z");
    const repo = actionRepository(now);
    const slug = "test-soon";
    const id = key();
    expect(await wishlist(repo, viewer, id, slug, true)).toEqual({ result: { on: true } });
    expect(await wishlist(repo, { ...viewer, userId: pixel }, key(), slug, true)).toEqual({ result: { on: true } });
    const before = await wishlistOf(viewer);
    const [row] = before;
    expect(row?.game.slug).toBe(slug);
    expect(
      (await playerNumbers(row!.game.id, new Date(now.epochMs()), new Date(now.epochMs() + 1), false)).wishlists,
    ).toBe(1);
    now.advance(1);
    expect(await wishlist(repo, viewer, id, slug, true)).toEqual({ result: { on: true } });
    expect(await wishlist(repo, viewer, key(), slug, true)).toBe(409);
    const removal = key();
    expect(await wishlist(repo, viewer, removal, slug, false)).toEqual({ result: { on: false } });
    expect(await wishlistOf(viewer)).toEqual([]);
    expect(await undoCommand({ ...viewer, userId: one }, removal)).toBe(404);
    for (let i = 0; i < 2; i++) expect(await undoCommand(viewer, removal)).toEqual({ result: { undone: true } });
    expect(await wishlistOf(viewer)).toEqual(before);
    await wishlist(repo, viewer, key(), slug, false);
    await call("wishlist", 409);
    await call("wishlist", 200, { body: { on: false } });
  }));

it("resolves all four taste choices, switches directions, and keeps opposing concurrent picks exclusive", () =>
  inside(async () => {
    await call("taste", 403, { userId: pixel });
    await call("learning", 200, { body: { on: false } });
    const id = key();
    await call("taste", 409, { id });
    await call("learning", 200);
    await call("taste", 200, { id });
    for (const [kind, value] of Object.entries({ game: gameId, maker: pixel, genre: "jumping", mood: "cozy" })) {
      const pick = (direction: string) => call("taste", 200, { body: { game: slug, kind, direction } });
      await pick("more");
      await pick("less");
      expect(await chipsOf(viewer)).toMatchObject([{ kind, value, direction: "less" }]);
      const card = (await (await call("card", 200)).json()) as { rows: { kind: string; direction: string }[] };
      expect(card.rows.find(row => row.kind === kind)?.direction).toBe("less");
      await Promise.all([pick("more"), pick("less")]);
      expect(await chipsOf(viewer)).toHaveLength(1);
      await pick("none");
      expect(await chipsOf(viewer)).toEqual([]);
    }
  }));

it("requires an active parent's yes before a teen can learn or save taste", () =>
  inside(async () => {
    const options = { userId: teen, ageBand: "under18" };
    await db().user.update({ where: { id: teen }, data: { adultOn: new Date("2099-01-01") } });
    await call("learning", 409, options);
    await call("taste", 409, options);
    const ask = await db().parentAsk.create({
      data: {
        teenUserId: teen,
        askedAt: new Date(0),
        answeredAt: new Date(1),
        answer: "yes",
        phoneHash: "a".repeat(64),
        tokenHash: "e".repeat(64),
      },
    });
    await call("learning", 200, options);
    await call("taste", 200, options);
    await db().parentAsk.update({ where: { id: ask.id }, data: { revokedAt: new Date(2) } });
    await call("taste", 409, options);
  }));

it("starts fresh and restores the exact earlier chips, questions and reset time once, only for their owner", () =>
  inside(async () => {
    const userId = one;
    const where = { userId };
    const previous = new Date(1234);
    await db().user.update({ where: { id: one }, data: { feedResetAt: previous } });
    const ask = await db().goodPickAsked.create({ data: { userId, gameId, askedAt: previous, answer: "yes" } });
    const chips = () => db().feedTaste.findMany({ where, orderBy: { id: "asc" } });
    const before = await chips();
    expect(before.length).toBeGreaterThan(0);
    const id = key();
    await call("fresh", 200, { userId, id });
    expect(await chips()).toEqual([]);
    expect(await db().goodPickAsked.count({ where })).toBe(0);
    await call("undo", 404, { params: { id } });
    const undo = () => call("undo", 200, { userId, params: { id }, body: { chips: [] } });
    await Promise.all([undo(), undo()]);
    expect(await chips()).toEqual(before);
    expect(await db().goodPickAsked.findFirst({ where })).toEqual(ask);
    expect((await db().user.findUniqueOrThrow({ where: { id: one } })).feedResetAt).toEqual(previous);
    const params = { chip: before[0]!.id };
    await call("chip", 404, { params });
    const remove = { userId, params, id: key() };
    await call("chip", 200, remove);
    await call("chip", 200, { ...remove, body: "invalid" });
    await undo();
    expect(await chips()).toEqual(before.slice(1));
  }));

it("shares 300 commands an hour, replays before counting, and refuses malformed requests before any query", async () => {
  for (const action of writes) await call(action, 403, { origin: null });
  for (const bad of ["BAD", "bad\0address"]) {
    await call("maker", 404, { params: { handle: bad } });
    await call("mark", 404, { params: { slug: bad } });
    await call("undo", 404, { params: { id: bad } });
  }
  await call("game", 415, { type: "text/plain" });
  await call("mark", 413, { body: "x".repeat(8193) });
  await call("chip", 400, { id: null });
  await inside(async () => {
    const userId = await createUser(db());
    const where = { key: "api:actions:" + userId };
    const id = key();
    const body = JSON.stringify({ on: true }).padEnd(8192);
    await call("mark", 200, { userId, id, body });
    await db().rateLimit.update({ where, data: { count: 299 } });
    await call("game", 200, { userId });
    await call("mark", 200, { userId, id });
    await call("mark", 409, { userId, id, body: { on: false } });
    expect((await db().rateLimit.findUniqueOrThrow({ where })).count).toBe(300);
    for (const action of writes) {
      const result = await call(action, 429, { userId });
      expect(Number(result.headers.get("retry-after"))).toBeGreaterThan(0);
    }
    expect(await db().commandReceipt.count({ where: { userId } })).toBe(2);
  });
});

it("sweeps multiple batches, keeps the exact cutoff and newer receipts and requires job authentication", () =>
  inside(async () => {
    const userId = await createUser(db());
    const cutoff = clock.epochMs() - 86_400_000;
    const rows = Array.from({ length: 504 }, (_, i) => ({
      id: key(),
      userId,
      madeAt: new Date(cutoff + i - 502),
      kind: "mark",
      fingerprint: "a".repeat(64),
    }));
    await db().commandReceipt.createMany({ data: rows });
    await call("sweep", 404);
    expect(await sweepCommands(clock)).toBe(502);
    expect(
      await db().commandReceipt.findMany({ where: { userId }, orderBy: { madeAt: "asc" }, select: { id: true } }),
    ).toEqual(rows.slice(-2).map(({ id }) => ({ id })));
    expect(await sweepCommands(clock)).toBe(0);
    // A number's wrong tries go with the same job, a day after the last one. The first run clears what was kept before.
    const tried = (letter: string, updatedAt: Date) => ({
      numberHash: letter.repeat(64),
      failures: 1,
      windowStartedAt: updatedAt,
      updatedAt,
    });
    await db().signInGuard.createMany({
      data: [tried("a", new Date(Date.now() - 25 * 3600_000)), tried("b", new Date(Date.now() - 23 * 3600_000))],
    });
    await call("sweep", 200, { auth: true });
    expect(await db().signInGuard.findMany({ select: { numberHash: true } })).toEqual([{ numberHash: "b".repeat(64) }]);
  }));

it("counts attentive playtest time, excludes own and staff sessions and combines paid and free plays", () =>
  inside(async () => {
    const userId = await createUser(db());
    expect(await playedSecondsOf(userId, gameId)).toEqual({ seconds: 0, playtestOnly: false });
    for (const [index, basis] of (["staff", "own_game", "playtest", "member", "free_game"] as const).entries()) {
      const startedAt = new Date(clock.epochMs() + index * 100000);
      const id = String(index).repeat(22);
      const owner = { id, gameId, userId, pullId };
      await db().playPass.create({ data: { ...owner, madeAt: startedAt, expiresAt: new Date(+startedAt + 200000) } });
      await db().playSession.create({ data: { ...owner, startedAt, basis, passId: id, tokenHash: "a".repeat(64) } });
      await db().playBeat.createMany({
        data: [30000, 65000, 90000].map(ms => ({
          sessionId: id,
          receivedAt: new Date(+startedAt + ms),
          attentive: ms !== 65000,
        })),
      });
      if (index === 2) expect(await playedSecondsOf(userId, gameId)).toEqual({ seconds: 55, playtestOnly: true });
    }
    expect(await playedBy(userId)).toEqual([
      { gameId, lastPlayed: new Date(clock.epochMs() + 400000), seconds: 165, playtestOnly: false },
    ]);
    expect(await playedSecondsOf(userId, gameId)).toEqual({ seconds: 165, playtestOnly: false });
  }));

it("uses only the server's send ids and removal snapshot when undoing", () =>
  inside(async () => {
    const userId = await createUser(db());
    const sendId = key(),
      removeId = key();
    const sentAt = new Date(clock.epochMs());
    const kept = await db().gameSend.create({ data: { fromId: userId, toId: one, gameId, sentAt } });
    await receipted({ userId, id: sendId, kind: "send", fingerprint: "a".repeat(64) }, async tx => {
      const made = await tx.gameSend.create({ data: { fromId: userId, toId: two, gameId, sentAt } });
      return { result: { sent: 2 }, undo: { type: "send", ids: [made.id] } };
    });
    await call("undo", 200, { userId, params: { id: sendId }, body: { ids: [kept.id] } });
    expect(await db().gameSend.findMany({ where: { fromId: userId } })).toEqual([kept]);

    const where = { userId, gameId };
    const before = await db().yourTurnRemoval.create({ data: { ...where, removedAt: new Date(1) } });
    await receipted({ userId, id: removeId, kind: "remove", fingerprint: "b".repeat(64) }, async tx => {
      await tx.yourTurnRemoval.updateMany({ where, data: { removedAt: sentAt } });
      return { result: { removed: true }, undo: { type: "remove", gameId, removedAt: before.removedAt.toISOString() } };
    });
    await call("undo", 200, { userId, params: { id: removeId } });
    expect(await db().yourTurnRemoval.findFirst({ where })).toEqual(before);
  }));
