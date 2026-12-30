import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { createHmac } from "node:crypto";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { list } from "../../../src/features/you/you.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { PUT } from "../../../src/routes/api/creators/posts/[post=id]/mark/+server.ts";
import { POST } from "../../../src/routes/api/creators/watched/+server.ts";
import { clipIn, creatorWorld } from "../../support/fan-clips.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], post: string;
const url = new URL("https://ruken.test"),
  viewer = { userId: "viewer", ageBand: "adult" as const };
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db);
  post = await clipIn(db, "shown");
});
afterAll(async () => {
  await database?.stop();
});

it("all three collections lose and recover a hidden post without deleting the mark", async () => {
  const reader = (production = false) => ({
    auth: { production, secret: "fixture" } as AppRoot["auth"],
    cookie: () => null,
  });
  for (const [kind, tab] of [
    ["save", "saved"],
    ["like", "liked"],
    ["repost", "reposts"],
  ] as const) {
    const read = (closed = false) => inside(() => list(viewer, tab, reader(closed)));
    await inside(async () => PUT(event({ kind, on: true })));
    try {
      expect(await read(true)).toEqual([]);
      expect(await read()).toMatchObject([{ post, name: "Moss Runner", creator: "creator" }]);
      await db.fanClipsOff.create({ data: { gameId: "game", at: new Date() } });
      try {
        expect(await read()).toEqual([]);
      } finally {
        await db.fanClipsOff.delete({ where: { gameId: "game" } });
      }
      expect(await read()).toMatchObject([{ post }]);
    } finally {
      await inside(async () => PUT(event({ kind, on: false })));
    }
  }
});

async function inside<T>(work: () => Promise<T>) {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}

const event = (
  body: object,
  production = false,
  origin = url.origin,
  who: (typeof viewer & { isStaff?: boolean }) | null = viewer,
) =>
  ({
    request: new Request(url, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    url,
    params: { post },
    getClientAddress: () => "192.0.2.10",
    locals: { viewer: who, root: { auth: { production, secret: "fixture" } } },
  }) as never;

it("refuses foreign origins, closed gates, invented marks and oversized batches", async () => {
  for (const route of [PUT, POST]) {
    const foreign = await route(event({}, false, "https://elsewhere.test")),
      shut = await route(event({}, true));
    expect([foreign.status, shut.status]).toEqual([403, 404]);
    for (const response of [foreign, shut]) expect(response.headers.get("cache-control")).toBe("private, no-store");
  }
  expect((await PUT(event({ kind: "follow", on: true }))).status).toBe(400);
  expect((await POST(event({ posts: Array(11).fill(post) }))).status).toBe(400);
  expect((await POST(event({ posts: [post], played: post }))).status).toBe(400);
});

it("the mark belongs to the post, repeats once and can be undone", async () => {
  const mark = (on: boolean) => inside(async () => (await PUT(event({ kind: "like", on }))).json());
  expect(await mark(true)).toEqual({ on: true, count: 1 });
  expect(await mark(true)).toEqual({ on: true, count: 1 });
  expect(await db.gameMark.count()).toBe(0);
  expect(await mark(false)).toEqual({ on: false, count: 0 });
});

it("counts one watch per post in the batch, one Play per tap and neither for a hidden post", async () => {
  const send = (body: object) => inside(async () => (await POST(event(body))).status);
  expect(await send({ posts: [post, post] })).toBe(204);
  expect(await send({ played: post })).toBe(204);
  await db.fanClipsOff.create({ data: { gameId: "game", at: new Date() } });
  try {
    expect(await send({ played: post })).toBe(204);
    expect(await inside(async () => (await PUT(event({ kind: "save", on: true }))).status)).toBe(404);
    expect((await db.postDay.aggregate({ _sum: { watched: true, played: true } }))._sum).toEqual({
      watched: 1,
      played: 1,
    });
  } finally {
    await db.fanClipsOff.delete({ where: { gameId: "game" } });
  }
});

it("rejects marks and weighted watch batches before writing, and skips staff counts", () =>
  inside(async () => {
    const guest = createHmac("sha256", "fixture").update("192.0.2.10").digest("hex");
    const keys = ["api:actions:viewer", "api:creator-watches:user:viewer", "api:creator-watches:address:" + guest];
    const totals = () => db.postDay.aggregate({ _sum: { watched: true, played: true } });
    const before = await totals();
    try {
      for (const key of keys) {
        const data = { count: key === keys[0] ? 300 : 119, lastRequest: BigInt(Date.now()) };
        await db.rateLimit.upsert({ where: { key }, create: { key, id: crypto.randomUUID(), ...data }, update: data });
      }
      const batch = { posts: [post, post] };
      for (const response of [
        await PUT(event({ kind: "like", on: true })),
        await POST(event(batch)),
        await POST(event(batch, false, url.origin, null)),
      ]) {
        expect(response.status).toBe(429);
        expect(response.headers.get("cache-control")).toBe("private, no-store");
        expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
      }
      expect(await db.creatorMark.count({ where: { postId: post, userId: viewer.userId } })).toBe(0);
      for (const body of [batch, { played: post }]) {
        const response = await POST(event(body, false, url.origin, { ...viewer, isStaff: true }));
        expect([response.status, response.headers.get("cache-control")]).toEqual([204, "private, no-store"]);
      }
      expect(await totals()).toEqual(before);
    } finally {
      await db.rateLimit.deleteMany({ where: { key: { in: keys } } });
    }
  }));
