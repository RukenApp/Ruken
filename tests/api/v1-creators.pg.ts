import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { readFileSync } from "node:fs";
import { GAMES, seed } from "../../scripts/seed-preview.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { CLIP_BYTES, clipIdOf, fanClipsToEncode, originalOf, startClip } from "../../src/features/creators/creators.ts";
import { factsKeyOf } from "../../src/features/games/ladders.ts";
import { setAiLimit } from "../../src/features/record/record.ts";
import { createFakeLooker, createOffLooker } from "../../src/lib/server/looker.ts";
import type { AppRoot } from "../../src/lib/server/root.ts";
import { words } from "../../src/lib/words/creators/en.ts";
import { GET as clips, POST as start } from "../../src/routes/api/v1/fan-clips/+server.ts";
import { PUT as send, DELETE as drop } from "../../src/routes/api/v1/fan-clips/[post=id]/+server.ts";
import { PUT as upload } from "../../src/routes/api/v1/fan-clips/[post=id]/file/+server.ts";
import { GET as streams } from "../../src/routes/api/v1/streams/+server.ts";
import { DELETE as unlink } from "../../src/routes/api/v1/streams/[place=place]/+server.ts";
import { GET as pay } from "../../src/routes/api/v1/money/creators/+server.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { asRequest } from "../support/books.ts";
import { creatorMonth } from "../support/creator-statement.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";
import { grownUp, liveStream } from "../support/posts.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], preview: PrismaClient;
const { id: gameId, slug, makerUserId } = GAMES[0],
  baseURL = "https://ruken.test";
const files = new MemoryFileStore(),
  auth = { production: false, secret: "test only", baseURL };
const sample = new Uint8Array(readFileSync("src/stories/clips/tall.mp4"));
const draft = { game: slug, type: "video/mp4", bytes: sample.length };

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  preview = db as unknown as PrismaClient;
  await seed(preview);
  await db.staffSwitch.upsert({
    where: { name: "ai_looks" },
    create: { name: "ai_looks", off: false, why: "", byId: "owner", at: new Date() },
    update: { off: false },
  });
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "owner", now: new Date() }));
});
afterAll(async () => {
  await database?.stop();
});

async function computer() {
  const userId = await grownUp(preview);
  const key =
    "rk_" +
    Array.from(crypto.getRandomValues(new Uint8Array(52)), n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32]).join("");
  await db.computerKey.create({ data: { userId, name: "Laptop", keyHash: sha256(key) } });
  return { userId, key };
}

type Handler = (event: never) => Response | Promise<Response>;
function call(handle: Handler, key: string, input?: object, post = "", query = "", off = false) {
  const method =
    handle === start
      ? "POST"
      : handle === send || handle === upload
        ? "PUT"
        : handle === drop || handle === unlink
          ? "DELETE"
          : "GET";
  const path =
    handle === pay
      ? "money/creators"
      : handle === streams
        ? "streams"
        : handle === unlink
          ? "streams/twitch"
          : "fan-clips" + (post ? "/" + post : "") + (handle === upload ? "/file" : "");
  const url = new URL("/api/v1/" + path + query, baseURL);
  const body = input instanceof Uint8Array ? new Uint8Array(input) : JSON.stringify(input);
  const headers = {
    authorization: "Bearer " + key,
    ...(body && { "content-length": String(Buffer.byteLength(body)) }),
  };
  const request = new Request(url, { method, headers, body });
  const root = { auth, files, looker: off ? createOffLooker() : createFakeLooker(), runInBackground: () => {} };
  return asRequest(db, async () =>
    handle({
      url,
      request,
      params: { post, place: "twitch" },
      locals: { root, viewer: { userId: makerUserId } },
    } as never),
  );
}

async function begin(key: string) {
  const response = await call(start, key, draft);
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

it("requires a key even with a session and rate limits every method before reading input", async () => {
  const { userId, key } = await computer();
  await db.rateLimit.create({ data: { key: "api:v1:" + userId, count: 120, lastRequest: BigInt(Date.now()) } });
  for (const route of [clips, start, upload, send, drop, streams, unlink, pay]) {
    expect((await call(route, "")).status).toBe(401);
    const response = await call(route, key);
    expect([response.status, response.headers.get("retry-after")]).toEqual([429, "60"]);
  }
});

it("only lets the key owner upload, list, send and delete a clip, and waits for the look", async () => {
  const { key, userId } = await computer(),
    other = await computer(),
    post = await begin(key);
  const submit = { says: "A close finish", send: true };
  expect(await (await call(clips, other.key)).json()).toEqual({ clips: [] });
  expect(await (await call(clips, key)).json()).toMatchObject({ clips: [{ id: post, state: "draft" }] });
  expect((await call(upload, other.key, sample, post)).status).toBe(404);
  expect((await call(send, other.key, submit, post)).status).toBe(404);
  expect((await call(drop, other.key, undefined, post)).status).toBe(404);
  expect((await call(send, key, submit, post)).status).toBe(409);
  expect((await call(upload, key, sample, post)).status).toBe(204);
  for (const change of [{ state: "shown" }, { durationMs: 20_000 }, { says: "x".repeat(101) }, { send: false }])
    expect((await call(send, key, { ...submit, ...change }, post)).status).toBe(400);
  expect(await (await call(send, key, submit, post, "", true)).json()).toEqual({ problem: words.post.rest });
  expect((await call(send, key, submit, post)).status).toBe(204);
  expect((await call(send, key, submit, post)).status).toBe(409);
  const row = () => db.creatorPost.findUniqueOrThrow({ where: { id: post } });
  expect(await row()).toMatchObject({ creatorUserId: userId, state: "making", shownAt: null });
  const facts = factsKeyOf(originalOf(post, 1, "video/mp4"));
  const encode = async (durationMs: number) => {
    await files.put(
      facts,
      new TextEncoder().encode(
        JSON.stringify({ width: 360, height: 640, durationMs, sizes: [240, 360], hasAudio: false, tries: 1 }),
      ),
    );
    await asRequest(db, () => fanClipsToEncode(files, undefined, { post, round: 1 }));
  };
  for (const duration of [14_999, 60_501]) {
    await encode(duration);
    expect(await row()).toMatchObject({ state: "making", shownAt: null });
  }
  await encode(15_000);
  expect(await row()).toMatchObject({ state: "waiting", shownAt: null });
  expect(
    await db.aiLook.count({
      where: { personId: userId, kind: "fan_clip", thingId: clipIdOf(post, 1), state: "waiting" },
    }),
  ).toBe(1);
  expect((await call(drop, key, undefined, post)).status).toBe(204);
  expect((await call(drop, key, undefined, post)).status).toBe(404);
});

it("checks the birthday, file size, type, sample bytes and upload counters", async () => {
  const { userId, key } = await computer();
  const production = { auth: { production: true } } as AppRoot;
  expect(await startClip(production, { userId, ageBand: "under18" }, draft)).toEqual({ problem: "age" });
  for (const bytes of [0, 1.5, CLIP_BYTES + 1]) expect((await call(start, key, { ...draft, bytes })).status).toBe(413);
  expect(await (await call(start, key, { ...draft, type: "image/png" })).json()).toEqual({
    problem: words.post.file.unreadable,
  });
  const post = await begin(key),
    changed = sample.slice();
  changed[0] = changed[0]! ^ 1;
  expect(await (await call(upload, key, changed, post)).json()).toEqual({ problem: words.post.file.sample });
  for (let i = 0; i < 5; i++) expect((await call(upload, key, sample, post)).status).toBe(204);
  const daily = await call(upload, key, sample, post);
  expect([daily.status, daily.headers.get("retry-after"), await daily.json()]).toEqual([
    429,
    "86400",
    { problem: words.post.file.daily },
  ]);
  await db.fanClip.update({ where: { postId: post }, data: { uploads: 20 } });
  expect(await (await call(upload, key, sample, post)).json()).toEqual({ problem: words.post.file.total });
  await db.rateLimit.update({
    where: { key: "api:v1-upload:" + userId },
    data: { count: 30, lastRequest: BigInt(Date.now()) },
  });
  const response = await call(upload, key, sample, post);
  expect([response.status, response.headers.get("retry-after")]).toEqual([429, "3600"]);
});

it("checks concurrent work both at creation and when sending an existing draft", async () => {
  const { key } = await computer(),
    posts: string[] = [];
  for (let i = 0; i < 3; i++) {
    const post = await begin(key);
    expect((await call(upload, key, sample, post)).status).toBe(204);
    posts.push(post);
  }
  for (const post of posts.slice(0, 2)) expect((await call(send, key, { send: true }, post)).status).toBe(204);
  const full = { problem: words.post.limit.going(2) };
  expect(await (await call(start, key, draft)).json()).toEqual(full);
  expect(await (await call(send, key, { send: true }, posts[2]!)).json()).toEqual(full);
});

it("counts the same drafts as the browser for the hourly, daily and kept limits", async () => {
  for (const [count, problem] of [
    [3, "hour"],
    [5, "day"],
    [100, "kept"],
  ] as const) {
    const { userId, key } = await computer(),
      createdAt = new Date(Date.now() - (count === 100 ? 172_800_000 : 0));
    const ids = Array.from({ length: count }, () => crypto.randomUUID());
    await db.creatorPost.createMany({
      data: ids.map(id => ({
        id,
        gameId,
        creatorUserId: userId,
        createdAt,
        kind: "clip" as const,
        state: "draft" as const,
      })),
    });
    await db.fanClip.createMany({ data: ids.map(postId => ({ postId, bytes: 1000, type: draft.type, uploads: 1 })) });
    const response = await call(start, key, draft);
    expect(await response.json()).toEqual({ problem: words.post.limit[problem](count) });
    expect(response.status).toBe(problem === "kept" ? 409 : 429);
  }
});

it("lists and unlinks only the caller's own channel", async () => {
  const { userId, key } = await computer(),
    other = await computer(),
    id = await liveStream(preview, userId, gameId);
  expect(await (await call(streams, other.key)).json()).toEqual({
    channels: { twitch: null, kick: null },
    streams: [],
  });
  expect((await call(unlink, other.key)).status).toBe(404);
  expect(await (await call(streams, key)).json()).toMatchObject({
    channels: { twitch: { name: "test_plays" } },
    streams: [{ id, state: "live" }],
  });
  expect((await call(unlink, key)).status).toBe(204);
  expect((await call(unlink, key)).status).toBe(404);
});

it("reads only the owner's final, with small counts hidden and no sources on returned money", async () => {
  const { userId, key } = await computer(),
    other = await computer(),
    month = "1913-04";
  await creatorMonth(db, userId, month, makerUserId, gameId);
  const money = () =>
    Promise.all([db.poolAsk.findMany(), db.poolVersion.findMany(), db.payoutWay.findMany(), db.payout.count()]);
  const before = await money(),
    query = "?month=" + month;
  expect((await call(pay, other.key, undefined, "", query)).status).toBe(404);
  expect(await (await call(pay, other.key)).json()).toMatchObject({ months: [], latest: [] });
  const statement = (await (await call(pay, key, undefined, "", query)).json()) as { lines: unknown[] };
  expect(statement.lines.slice(1)).toEqual([
    { key: "players-back", source: "players-back", cents: -150, players: "few" },
    { key: "players-again", source: "players-again", cents: 50, players: "few" },
  ]);
  expect(JSON.stringify(statement)).not.toContain("playerUserId");
  expect(await (await call(pay, key, undefined, "", "?percent=100&bank=changed")).json()).toMatchObject({
    months: [{ month, cents: 1700 }],
    latest: statement.lines,
    players: "few",
  });
  expect(await money()).toEqual(before);
});

it("reserves the shared daily allowance across keys and the browser", async () => {
  const userId = await grownUp(preview),
    at = new Date();
  const ids = Array.from({ length: 50 }, () => crypto.randomUUID());
  await db.creatorPost.createMany({
    data: ids.map(id => ({
      id,
      gameId,
      creatorUserId: userId,
      createdAt: at,
      kind: "clip" as const,
      state: "draft" as const,
    })),
  });
  await db.fanClip.createMany({ data: ids.map(postId => ({ postId, bytes: 1000, type: draft.type, uploads: 1 })) });
  try {
    const other = await computer();
    const response = await call(start, other.key, draft);
    expect([response.status, await response.json()]).toEqual([429, { problem: words.post.limit.everyone }]);
  } finally {
    await db.creatorPost.updateMany({ where: { id: { in: ids } }, data: { state: "deleted" } });
  }
});
