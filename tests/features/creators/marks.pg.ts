import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/creators/posts/[post=id]/mark/+server.ts";
import { POST } from "../../../src/routes/api/creators/watched/+server.ts";
import { clipIn, creatorWorld } from "../../support/fan-clips.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], post: string;
const url = new URL("https://ruken.test"), viewer = { userId: "viewer", ageBand: "adult" as const };
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db);
  post = await clipIn(db, "shown");
});
afterAll(async () => { await database?.stop(); });

async function inside<T>(work: () => Promise<T>) {
  let answer: T;
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { answer = await work(); return new Response(); } });
  return answer!;
}

const event = (body: object, production = false, origin = url.origin) => ({
  request: new Request(url, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }),
  url, params: { post }, locals: { viewer, root: { auth: { production } } },
}) as never;

it("refuses foreign origins, closed gates, invented marks and oversized batches", async () => {
  for (const route of [PUT, POST]) {
    expect((await route(event({}, false, "https://elsewhere.test"))).status).toBe(403);
    expect((await route(event({}, true))).status).toBe(404);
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
    expect((await db.postDay.aggregate({ _sum: { watched: true, played: true } }))._sum).toEqual({ watched: 1, played: 1 });
  } finally { await db.fanClipsOff.delete({ where: { gameId: "game" } }); }
});
