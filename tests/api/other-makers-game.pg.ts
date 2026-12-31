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
};
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const key = "rk_" + "s".repeat(52);
let database: TestDatabase;
const files = new MemoryFileStore(),
  locals = {
    opensAt: null,
    auth: { production: false, secret: "synthetic-secret-for-tests-only", baseURL: origin },
    files,
    github: null,
    services: {},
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
/** Everything a press on a game could leave behind: how many rows each table has, and the game itself. */
async function all(slug: string) {
  const db = database.prisma as unknown as Record<string, { count?: () => Promise<number> }>;
  const tables = Object.keys(db).filter(name => /^game|^extra|^play|^award|^signal|^talk|^helpThread/.test(name));
  return JSON.stringify(
    [
      await database.prisma.game.findUniqueOrThrow({ where: { slug } }),
      ...(await Promise.all(tables.map(async name => [name, await db[name]?.count?.()]))),
      files.keys(),
    ],
    (_, value: unknown) => (typeof value === "bigint" ? String(value) : value),
  );
}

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
  // The whole key of a computer they let in. One with a role would be refused for that alone.
  await database.prisma.computerKey.create({ data: { userId: "stranger", name: "Laptop", keyHash: sha256(key) } });
});
afterAll(async () => {
  await database?.stop();
});

it("finds the addresses", () => {
  expect(routes.length).toBeGreaterThan(80);
});

it.each(routes)("%s does nothing for another maker, and shows them nothing", async path => {
  const module = (await import(root + path)) as Record<string, ((event: never) => Promise<Response>) | undefined>,
    route = path.slice("src/routes".length, -"/+server.ts".length),
    slug = GAMES[0].slug,
    before = await all(slug);
  const params = Object.fromEntries([...route.matchAll(/\[(\w+)(?:=\w+)?\]/g)].map(([, name]) => [name, "x1"]));
  params.game = slug;
  if ("language" in params) params.language = "es";
  if ("shape" in params) params.shape = "wide";
  for (const method of METHODS) {
    const run = module[method];
    if (!run) continue;
    await database.prisma.rateLimit.deleteMany();
    const url = new URL(origin + route.replace("[game]", slug)),
      body = method === "GET" ? undefined : JSON.stringify(BODIES[route.slice("/api/".length)] ?? {});
    const response = await inside(async () => {
      try {
        return await run({
          url,
          params,
          route: { id: route },
          getClientAddress: () => "192.0.2.4",
          cookies: { get: () => undefined, set: () => {}, delete: () => {} },
          request: new Request(url, {
            method,
            body,
            headers: {
              origin,
              authorization: "Bearer " + key,
              ...(body && {
                "content-type": "application/json",
                "content-length": String(body.length),
                "idempotency-key": crypto.randomUUID(),
              }),
            },
          }),
          locals: {
            root: locals,
            viewer: {
              userId: "stranger",
              name: "Stranger",
              handle: "stranger",
              ageBand: "adult",
              teams: [],
              isStaff: false,
            },
            person: { userId: "stranger", sessionId: "none" },
          },
        } as never);
      } catch (thrown) {
        // Kit's own error() is thrown, and says its status.
        const { status } = thrown as { status?: number };
        if (!status) throw thrown;
        return new Response(null, { status });
      }
    });
    expect([method, response.status, await response.text()].join(" ")).toMatch(/^\w+ 40[34] /);
  }
  expect(await all(slug)).toBe(before);
});
