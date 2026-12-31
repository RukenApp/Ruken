// Every address about one maker's game, asked by another maker who is signed in, and by a computer with that maker's key. A new address is in
// here from its first day, so one that forgets to ask whose game it is fails.
import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { Glob } from "bun";
import { GAMES, seed } from "../../scripts/seed-preview.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { createFakeMailer } from "../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../src/lib/server/text.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";

setDefaultTimeout(120_000);
const origin = "http://localhost",
  root = new URL("../../", import.meta.url).pathname,
  routes = ["make", "v1/games"]
    .flatMap(area =>
      [...new Glob("**/+server.ts").scanSync(`${root}src/routes/api/${area}`)].map(
        path => `src/routes/api/${area}/${path}`,
      ),
    )
    .filter(path => path.includes("[game]"))
    .sort();
/** What an address wants before it asks whose game it is. */
const BODIES: Record<string, object> = {
  "make/[game]/playtesters": { link: "new", asking: true, id: "x", action: "yes" },
  "make/[game]/playtesters/invite": { to: "stranger" },
  "make/[game]/reviews/[review=id]/answer": { words: "Thank you." },
  "make/[game]/talks/[talk=id]/closed": { on: true },
  "make/[game]/talks/[talk=id]/pin": { on: true },
  "make/[game]/versions": { number: 0 },
};
const NOTHING = "a".repeat(24);
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const KEYS = { stranger: "rk_" + "s".repeat(52), owner: "rk_" + "o".repeat(52) };
let database: TestDatabase;
const files = new MemoryFileStore(),
  locals = {
    opensAt: null,
    auth: { production: false, secret: "synthetic-secret-for-tests-only", baseURL: origin },
    files,
    github: null,
    services: {},
    looker: { name: "off" },
    texter: createFakeTexter(),
    mailer: createFakeMailer(),
    placeOf: () => ({ country: null, city: null }),
    runInBackground: (work: () => Promise<unknown>) => void work(),
  };
const inside = (work: () => Promise<Response | void>) =>
  databasePerRequest(
    () => database.prisma,
    () => {},
  )({ event: {} as never, resolve: async () => (await work()) ?? new Response() });
/** Everything a press on a game could leave behind: every row about games and what people wrote on them, and the files. */
async function all() {
  const db = database.prisma as unknown as Record<string, { findMany?: () => Promise<unknown[]> }>;
  const tables = Object.keys(db).filter(name => /^(game|extra|play|award|signal|talk|review|help|page)/.test(name));
  const rows = await Promise.all(
    tables.map(async name => [name, (await db[name]?.findMany?.())?.map(row => said(row)).sort()]),
  );
  return said([rows, files.keys()]);
}
const said = (value: unknown) =>
  JSON.stringify(value, (_, one: unknown) => (typeof one === "bigint" ? String(one) : one));
const LIVE = GAMES[0].slug;
/** Only a game that isn't out yet has people who try it. */
const gameFor = (path: string) => (path.includes("/playtesters") ? "test-soon" : LIVE);
/** Real things on that game where it has them, so an address isn't refused for the shape of an id before it asks whose game it is. */
const params: Record<string, string> = {};
const owners: Record<string, string> = {};

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
  await database.prisma.user.create({
    data: {
      id: "stranger",
      name: "Stranger",
      email: "stranger@example.test",
      adultOn: new Date("2020-01-01"),
      makerPage: { create: { handle: "stranger", name: "Stranger", listed: true } },
    },
  });
  const db = database.prisma,
    { id: gameId, makerUserId: owner } = await db.game.findUniqueOrThrow({ where: { slug: LIVE } }),
    soon = await db.game.findUniqueOrThrow({ where: { slug: "test-soon" } });
  Object.assign(owners, { [LIVE]: owner, "test-soon": soon.makerUserId });
  // The whole key of a computer they let in. One with a role would be refused for that alone.
  for (const [userId, key] of [
    ["stranger", KEYS.stranger],
    [owner, KEYS.owner],
  ] as const)
    await db.computerKey.create({ data: { userId, name: "Laptop", keyHash: sha256(key) } });
  const on = { where: { gameId } },
    question = await db.helpThread.findFirstOrThrow({ ...on, include: { messages: true } });
  Object.assign(params, {
    review: (await db.playerReview.findFirstOrThrow(on)).id,
    talk: (await db.talk.findFirstOrThrow(on)).id,
    thread: question.id,
    message: question.messages[0]!.id,
    language: "es",
    shape: "wide",
    n: "0",
    part: "age",
    code: "first",
    handle: "stranger",
    piece: "1",
    id: (await db.gameUpdate.findFirstOrThrow(on)).id,
  });
});
afterAll(async () => {
  await database?.stop();
});

it("finds the addresses", () => {
  expect(routes.length).toBeGreaterThan(80);
});

async function press(path: string, method: (typeof METHODS)[number], who: "stranger" | "owner") {
  const module = (await import(root + path)) as Record<string, ((event: never) => Promise<Response>) | undefined>,
    route = path.slice("src/routes".length, -"/+server.ts".length),
    run = module[method];
  if (!run) return null;
  await database.prisma.rateLimit.deleteMany();
  const slug = gameFor(path),
    names = [...route.matchAll(/\[(\w+)(?:=\w+)?\]/g)].map(([, name]) => name!),
    url = new URL(origin + route.replace("[game]", slug)),
    userId = who === "owner" ? owners[slug]! : who,
    body = method === "GET" ? undefined : JSON.stringify(BODIES[route.slice("/api/".length)] ?? {});
  const response = await inside(async () => {
    try {
      return await run({
        url,
        params: { ...Object.fromEntries(names.map(name => [name, params[name] ?? NOTHING])), game: slug },
        route: { id: route },
        getClientAddress: () => "192.0.2.4",
        cookies: { get: () => undefined, set: () => {}, delete: () => {} },
        request: new Request(url, {
          method,
          body,
          headers: {
            origin,
            authorization: "Bearer " + KEYS[who],
            ...(body && {
              "content-type": "application/json",
              "content-length": String(body.length),
              "idempotency-key": crypto.randomUUID(),
            }),
          },
        }),
        locals: {
          root: locals,
          viewer: { userId, name: who, handle: who, ageBand: "adult", teams: [], isStaff: false },
          person: { userId, sessionId: "none" },
        },
      } as never);
    } catch (thrown) {
      // Kit's own error() is thrown, and says its status.
      const { status } = thrown as { status?: number };
      if (status) return new Response(null, { status });
      // Its owner got as far as the work itself, which this test has no outside services for.
      if (who === "owner") return new Response(null, { status: 500 });
      throw thrown;
    }
  });
  return [method, response.status, await response.text()].join(" ");
}

it.each(routes)("%s does nothing for another maker, and shows them nothing", async path => {
  const before = await all(),
    answers: Record<string, string> = {};
  for (const method of METHODS) {
    const answer = await press(path, method, "stranger");
    if (!answer) continue;
    expect(answer).toMatch(/^\w+ 40[34] /);
    answers[method] = answer;
  }
  expect(await all()).toBe(before);
  // The same ask from its owner gets another answer, so it was refused for whose game it is and nothing else.
  for (const method of METHODS)
    if (answers[method]) expect(await press(path, method, "owner")).not.toBe(answers[method]!);
});
