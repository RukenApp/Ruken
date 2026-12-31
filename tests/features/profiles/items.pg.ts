import { afterAll, beforeAll, expect, it } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import type { Hidden } from "../../../src/lib/hidden.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { GET } from "../../../src/routes/api/pages/[handle]/items/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const site = "https://example.test";
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

async function read(
  status: number,
  {
    handle = "test-player-one",
    query = "tab=reposts",
    origin,
    userId,
    address = "192.0.2.1",
    hides,
  }: {
    handle?: string;
    query?: string;
    origin?: string;
    userId?: string;
    address?: string;
    hides?: ReadonlySet<Hidden>;
  } = {},
) {
  const url = new URL("/api/pages/" + handle + "/items?" + query, site);
  const request = new Request(url, { headers: origin === undefined ? {} : { origin } });
  const locals = { viewer: userId ? { userId, ageBand: "adult" } : null, root: { auth: { secret: "test" }, hides } };
  const event = { params: { handle }, request, url, locals, getClientAddress: () => address } as never;
  const run = databasePerRequest(
    () => database.prisma,
    () => {},
  );
  const response = await run({ event, resolve: async () => GET(event) });
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body = await response.text();
  if (status !== 200) expect(body).toBe("");
  return { body, headers: Object.fromEntries(response.headers) };
}

it("checks Origin before handle and accepts same-origin reads with or without the header", async () => {
  expect(JSON.parse((await read(200)).body).items.length).toBeGreaterThan(0);
  await read(200, { origin: site, query: "tab=reviews&offset=0" });
  await read(200, { query: "tab=reposts&offset=2000" });
  await read(403, { origin: "https://elsewhere.test", handle: "!" });
  await read(403, { origin: "" });
});

it("answers no list of a feature that is off", async () => {
  const hides: ReadonlySet<Hidden> = new Set(["reviews"]);
  await read(404, { query: "tab=reviews", hides });
  await read(200, { query: "tab=reposts", hides });
});

it("rejects malformed tabs and offsets before reading a list", async () => {
  for (const query of ["", "tab=", "tab=Reposts", "tab=likes", "tab=reviews%20"]) await read(400, { query });
  for (const raw of ["", " ", "0x10", "1e2", "+5", "-1", "01", "1.5", "2001", "10000", "999999999999"])
    await read(400, { query: "tab=reviews&offset=" + encodeURIComponent(raw) });
});

it("answers every inaccessible address with the same empty 404 and headers", async () => {
  const missing = await read(404, { handle: "no-such-member" });
  for (const handle of ["!", "test-player-four", "test-player-five"])
    expect(await read(404, { handle })).toEqual(missing);
  expect(await read(404, { handle: "test-player-five", userId: "seed-member-two" })).toEqual(missing);
});

it("shares the minute budget across tabs per client address or signed-in account", async () => {
  const address = "192.0.2.2";
  for (const userId of [undefined, "seed-member-one"]) {
    const max = userId ? 120 : 30;
    for (let i = 0; i < max; i++) await read(200, { userId, address, query: i % 2 ? "tab=reviews" : "tab=reposts" });
    const limited = await read(429, { userId, address: userId ? "192.0.2.3" : address });
    expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
    expect(Number(limited.headers["retry-after"])).toBeLessThanOrEqual(60);
  }
  await read(200, { address: "192.0.2.3" });
  await read(200, { address, userId: "seed-member-two" });
}, 30_000);
