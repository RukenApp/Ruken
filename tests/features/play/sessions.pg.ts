import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { GAMES, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { checkPass, PASS_LIFE_MS, PASS_MIN_LEFT_MS } from "../../../src/features/play/pass.ts";
import { playOf } from "../../../src/features/play/play.ts";
import { playRepository } from "../../../src/features/play/repository.ts";
import { recordBeat, startPlay } from "../../../src/features/play/sessions.ts";
import { PLAY_SESSION_LIFE_MS } from "../../../src/features/play/time.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as beat } from "../../../src/routes/api/play/beat/+server.ts";
import { POST as report } from "../../../src/routes/api/play/load-failed/+server.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_play_${process.pid}`;
const admin = new pg.Client({ connectionString: database });
const connectionString = new URL("/" + name, database).href;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const handle = databasePerRequest(
  () => db as never,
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
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME, DIRECT_DATABASE_URL: connectionString },
  });
  await seed(db);
}, 120_000);

afterAll(async () => {
  await db.$disconnect();
  await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  await admin.end();
});

const game = GAMES[0];
const viewer = { userId: MEMBERS[0].id, isStaff: false, isMember: true, ageBand: "adult", ageVerified: true } as const;
const input = { viewer, slug: game.slug, clientAddress: "127.0.0.1" };
const settings = {
  siteOrigin: "https://app.test",
  address: (host: string) => `https://${host}.games.test`,
  passSecret: "play-tests",
  rateLimiter: { hit: async () => ({ allowed: true }) },
};

it("issues no passes or sessions on refusal and checks the per-address limit before signing", async () => {
  await request(async () => {
    const count = () => Promise.all([db.playPass.count(), db.playSession.count()]);
    const before = await count();
    const play = playOf(settings);
    expect(await play.startPlay({ ...input, viewer: null })).toEqual({ refused: "sign-in" });
    expect(await play.startPlay({ ...input, viewer: { ...viewer, isMember: false } })).toEqual({ refused: "join" });
    expect(await play.startPlay({ ...input, slug: "missing" })).toEqual({ refused: "missing" });
    const limited = playOf({
      ...settings,
      rateLimiter: {
        hit: async (key, rule) => {
          expect(key).toBe("api:play-start:127.0.0.1");
          expect(rule).toEqual({ max: 30, windowMs: 60_000 });
          return { allowed: false };
        },
      },
    });
    expect(await limited.startPlay(input)).toEqual({ refused: "busy" });
    const unsafe = playOf({ ...settings, address: name => settings.siteOrigin + "/" + name });
    expect(await unsafe.startPlay(input)).toEqual({ refused: "unavailable" });
    expect(await count()).toEqual(before);
  });
});

it("reuses only the same player's live pull with four hours left and hashes every fresh token", async () => {
  await request(async () => {
    const clock = new TestClock("2030-01-01T00:00:00Z");
    const deps = { ...settings, clock, repository: playRepository() };
    async function launch(userId: string) {
      const started = await startPlay(deps, { ...input, viewer: { ...viewer, userId } });
      if ("refused" in started) throw new Error(started.refused);
      return started;
    }
    const first = await launch(viewer.userId);
    const url = new URL(first.frameUrl);
    expect(url.host).toBe(`g-${game.publicId}.games.test`);
    const claims = checkPass(url.pathname.split("/")[1]!, settings.passSecret, clock.epochMs());
    expect(claims).toMatchObject({
      game: game.publicId,
      pull: game.pullId,
      expiresAtMs: clock.epochMs() + PASS_LIFE_MS,
    });
    const row = await db.playSession.findUniqueOrThrow({ where: { id: first.session.id } });
    expect(row).toMatchObject({
      passId: claims!.id,
      userId: viewer.userId,
      gameId: game.id,
      pullId: game.pullId,
      basis: "member",
      tokenHash: createHash("sha256").update(first.session.token).digest("hex"),
    });
    expect(JSON.stringify(row)).not.toContain(first.session.token);
    expect((await launch(MEMBERS[1].id)).frameUrl).not.toBe(first.frameUrl);
    clock.advance(PASS_LIFE_MS - PASS_MIN_LEFT_MS);
    const again = await launch(viewer.userId);
    expect(again.frameUrl).toBe(first.frameUrl);
    expect(again.session.token).not.toBe(first.session.token);
    expect(again.session.id).not.toBe(first.session.id);
    clock.advance(1);
    expect((await launch(viewer.userId)).frameUrl).not.toBe(first.frameUrl);

    const send = (attentive: boolean) =>
      recordBeat(deps.repository, clock, {
        sessionId: first.session.id,
        token: first.session.token,
        attentive,
      });
    expect(await send(false)).toBe("recorded");
    clock.advance(4999);
    expect(await send(true)).toBe("too_soon");
    clock.advance(1);
    expect(await send(true)).toBe("recorded");
    clock.advance(PLAY_SESSION_LIFE_MS);
    expect(await send(true)).toBe("over");
    const beats = await db.playBeat.findMany({
      where: { sessionId: first.session.id },
      orderBy: { receivedAt: "asc" },
    });
    expect(beats.map(b => b.attentive)).toEqual([false, true]);
    expect(beats[1]!.receivedAt.getTime() - beats[0]!.receivedAt.getTime()).toBe(5000);
    const remove = db.$executeRaw`DELETE FROM "PlayBeat" WHERE id = ${beats[0]!.id}`;
    await expect(Promise.resolve(remove)).rejects.toThrow(/PlayBeat is append-only/);
  });
});

it("gives the cards over a game its maker's photo as it is now, only while others may see it", async () => {
  await request(async () => {
    const { makerUserId } = await db.game.findUniqueOrThrow({ where: { slug: game.slug } }),
      { photoKey, listed } = await db.makerPage.findUniqueOrThrow({ where: { userId: makerUserId } }),
      { adultOn } = await db.user.findUniqueOrThrow({ where: { id: makerUserId } });
    const photo = async () => (await playRepository().gameBySlug(game.slug))!.preview.makerPhoto,
      page = (data: object) => db.makerPage.update({ where: { userId: makerUserId }, data }),
      person = (data: object) => db.user.update({ where: { id: makerUserId }, data });
    await person({ adultOn: new Date("2000-01-01") });
    await page({ photoKey: null, listed: true });
    expect(await photo()).toBeNull();
    for (const key of ["photos/00000000000000a1.png", "photos/00000000000000a2.png"]) {
      await page({ photoKey: key });
      expect(await photo()).toBe("/media/" + key);
    }
    await page({ listed: false });
    expect(await photo()).toBeNull();
    await page({ listed: true });
    await person({ status: "pending_deletion" });
    expect(await photo()).toBeNull();
    await person({ status: "active", adultOn });
    await page({ photoKey, listed });
  });
});

it("says in the pass that an Unreal game runs on threads, and only for the files that hold its engine", async () => {
  await request(async () => {
    const clock = new TestClock("2030-02-01T00:00:00Z"),
      deps = { ...settings, repository: playRepository(), clock };
    const claims = async () => {
      const play = await startPlay(deps, input);
      if ("refused" in play) throw new Error(play.refused);
      return {
        threads: play.threads,
        pass: checkPass(new URL(play.frameUrl).pathname.split("/")[1]!, settings.passSecret, clock.epochMs()),
      };
    };
    const file = (path: string) =>
      db.gameFile.create({ data: { pullId: game.pullId, path, bytes: 1, contentType: "application/wasm" } });
    // It has the name of the folder but isn't in it.
    const near = await file("deep/er/Binaries/Wasm/Moss.wasm");
    const before = await claims();
    expect(before.threads).toBe(false);
    expect(before.pass).not.toHaveProperty("threads");
    const engine = await file("Moss/Binaries/Wasm/Moss-Wasm-Shipping.wasm");
    try {
      const after = await claims();
      expect(after.threads).toBe(true);
      expect(after.pass).toEqual({ ...before.pass!, threads: true });
    } finally {
      await db.gameFile.deleteMany({ where: { id: { in: [near.id, engine.id] } } });
    }
  });
});

it("authenticates beacons by token and serializes simultaneous first beats", async () => {
  await request(async () => {
    const started = await playOf(settings).startPlay({ ...input, slug: GAMES[1].slug });
    if ("refused" in started) throw new Error(started.refused);
    const { id: session, token } = started.session;
    const url = new URL("https://app.test/api/play/beat");
    const post = async (value: string) =>
      (
        await beat({
          url,
          request: new Request(url, { method: "POST", body: value }),
          get locals() {
            throw new Error("A beacon without an Origin read the viewer.");
          },
        } as never)
      ).status;
    const body = JSON.stringify({ session, token, attentive: true });
    expect(await post("{")).toBe(400);
    expect(await post(body + " ".repeat(1000))).toBe(400);
    expect(await post(JSON.stringify({ session, token, attentive: "yes" }))).toBe(400);
    expect(await post(JSON.stringify({ session, token: "wrong", attentive: true }))).toBe(404);
    expect((await Promise.all([post(body), post(body)])).sort()).toEqual([204, 429]);
    expect(await db.playBeat.count({ where: { sessionId: session } })).toBe(1);
  });
});

it("records no more play once the player is suspended, and does again after a lift", async () => {
  await request(async () => {
    const started = await playOf(settings).startPlay({ ...input, slug: GAMES[1].slug });
    if ("refused" in started) throw new Error(started.refused);
    const { id: session, token } = started.session,
      clock = new TestClock(new Date(Date.now() + 60_000).toISOString());
    const send = () => recordBeat(playRepository(), clock, { sessionId: session, token, attentive: true });
    const hold = (until: Date | null) =>
      db.accountHold.create({
        data: {
          userId: viewer.userId,
          kind: until ? "days" : "for_good",
          reason: "scam",
          fromAt: new Date(clock.epochMs()),
          until,
          madeById: "staff",
        },
      });
    const count = () => db.playBeat.count({ where: { sessionId: session } });
    try {
      expect(await send()).toBe("recorded");
      const { id } = await hold(new Date(clock.epochMs() + 60_000));
      clock.advance(30_000);
      expect([await send(), await count()]).toEqual(["over", 1]);
      clock.advance(30_000);
      expect([await send(), await count()]).toEqual(["recorded", 2]);
      await db.accountHold.update({ where: { id }, data: { until: new Date(clock.epochMs() + 600_000) } });
      clock.advance(30_000);
      expect(await send()).toBe("over");
      await db.accountHold.update({ where: { id }, data: { liftedAt: new Date(clock.epochMs()) } });
      expect(await send()).toBe("recorded");
      await hold(null);
      clock.advance(30_000);
      expect([await send(), await count()]).toEqual(["over", 3]);
    } finally {
      await db.accountHold.deleteMany({ where: { userId: viewer.userId } });
    }
  });
});

it("takes the reporter only from locals and updates their one broken-game report", async () => {
  await request(async () => {
    const url = new URL("https://app.test/api/play/load-failed");
    const post = async (locals: object, gameId: string, origin = url.origin) =>
      (
        await report({
          locals,
          url,
          request: new Request(url, {
            method: "POST",
            headers: { "content-type": "application/json", origin },
            body: JSON.stringify({ gameId, userId: MEMBERS[1].id }),
          }),
        } as never)
      ).status;
    expect(await post({}, game.id)).toBe(401);
    expect(await post({ viewer: null }, game.id)).toBe(401);
    expect(await post({ viewer }, game.id, "https://games.test")).toBe(403);
    expect(await post({ viewer }, "missing")).toBe(404);
    for (const ageBand of ["under16", "under18"]) {
      expect(await post({ viewer: { ...viewer, ageBand } }, "seed-game-night")).toBe(404);
    }
    await db.game.update({ where: { id: GAMES[1].id }, data: { ageRating: "age_16" } });
    expect(await post({ viewer: { ...viewer, ageBand: "under16" } }, GAMES[1].id)).toBe(404);
    expect(await post({ viewer }, game.id)).toBe(204);
    expect(await post({ viewer }, game.id)).toBe(204);
    expect(
      await db.gameReport.findMany({
        orderBy: { gameId: "asc" },
        select: { userId: true, gameId: true, reason: true },
      }),
    ).toEqual([
      { userId: MEMBERS[1].id, gameId: "seed-game-bloom", reason: "ads" },
      { userId: viewer.userId, gameId: game.id, reason: "broken" },
      { userId: MEMBERS[0].id, gameId: "seed-game-tide", reason: "broken" },
    ]);
  });
});

it("limits problem reports by viewer and never discloses a hidden game", async () => {
  const { POST } = await import("../../../src/routes/api/games/[slug]/report/+server.ts");
  await request(async () => {
    const url = new URL("https://app.test/api/games/" + game.slug + "/report");
    const post = async (slug: string, identity: object | null, origin: string | null = url.origin, reason = "broken") =>
      POST({
        locals: { viewer: identity },
        url,
        params: { slug },
        request: new Request(url, {
          method: "POST",
          headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
          body: JSON.stringify({ reason, note: "  test  ", userId: MEMBERS[1].id }),
        }),
      } as never);
    expect((await post(game.slug, null)).status).toBe(401);
    for (const origin of [null, "https://games.test"]) expect((await post(game.slug, viewer, origin)).status).toBe(403);
    expect((await post(game.slug, viewer, url.origin, "invalid")).status).toBe(400);
    expect((await post("test-night", { ...viewer, ageBand: "under18" })).status).toBe(404);
    expect((await post(game.slug, { ...viewer, userId: "seed-maker-pixel" })).status).toBe(403);
    for (let i = 0; i < 10; i++) expect((await post(game.slug, viewer, url.origin, "scam")).status).toBe(204);
    const blocked = await post(game.slug, viewer);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(
      await db.gameReport.findMany({
        orderBy: { gameId: "asc" },
        select: { userId: true, gameId: true, reason: true, note: true },
      }),
    ).toEqual([
      { userId: MEMBERS[1].id, gameId: "seed-game-bloom", reason: "ads", note: null },
      { userId: viewer.userId, gameId: game.id, reason: "scam", note: "test" },
      { userId: MEMBERS[0].id, gameId: "seed-game-tide", reason: "broken", note: null },
    ]);
  });
});
