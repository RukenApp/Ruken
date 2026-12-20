import { expect, it, mock } from "bun:test";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";

// Use the same Node client as the request-root tests before loading any Worker SQL helpers.
mock.module("../../../src/lib/server/generated/prisma/client.ts", () => import("../../support/generated/prisma/client.ts"));
const { GET } = await import("../../../src/routes/api/inbox/+server.ts");
const { POST } = await import("../../../src/routes/api/inbox/seen/+server.ts");

const origin = "https://example.test";
const asOf = "2026-12-20T12:00:00.000Z";

async function call(method: "GET" | "POST", status: number, input = "", signedIn = true, from = origin, count = 1) {
  const url = new URL("/api/inbox" + (method === "GET" ? input : "/seen"), origin);
  const request = new Request(url, { method, headers: { origin: from, "content-type": "application/json" },
    body: method === "POST" ? input : undefined });
  const locals = { viewer: signedIn ? { userId: "one", ageBand: "adult" } : null, root: { opensAt: null } };
  let writes = 0, reads = 0;
  const db = {
    $queryRaw(query: TemplateStringsArray | { text: string }, ...args: unknown[]) {
      if ("text" in query) {
        reads++;
        expect(query.text).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/);
        return [];
      }
      expect(args[1]).toBe(method === "GET" ? "api:inbox:read:one" : "api:inbox:seen:one");
      return [{ count, lastRequest: args[3] }];
    },
    $executeRaw(query: TemplateStringsArray, user: string, date: Date) {
      writes++;
      expect(query[0]).toContain('INSERT INTO "InboxState"');
      expect(user).toBe("one");
      expect(date.toISOString()).toBe(asOf);
    },
  };
  const event = { locals, url, request } as never;
  const handle = databasePerRequest(() => db as unknown as PrismaClient, () => {});
  const response = await handle({ event, resolve: async () => (method === "GET" ? GET : POST)(event) });
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(writes).toBe(status === 204 ? 1 : 0);
  expect(reads).toBe(status === 200 ? 1 : 0);
  if (status === 200) expect(await response.json()).toMatchObject({ next: null, rows: [], seenAt: new Date(0).toISOString() });
}

it("authenticates, limits and validates reads without marking seen", async () => {
  await call("GET", 401, "", false);
  for (const query of ["?filter=", "?filter=unknown", "?cursor=", "?cursor=bad"]) await call("GET", 400, query);
  for (const query of ["", "?filter=answers", "?filter=games"]) await call("GET", 200, query, true, origin, 120);
  await call("GET", 429, "", true, origin, 121);
});

it("guards the origin before auth and limits even streamed seen bodies", async () => {
  await call("POST", 403, "", false, "https://elsewhere.test");
  await call("POST", 401, "", false);
  const body = JSON.stringify({ asOf });
  for (const input of ["", "{}", "null", "{", '{"asOf":"soon"}', JSON.stringify({ asOf, extra: 1 }), body + " ".repeat(256)])
    await call("POST", 400, input);
  await call("POST", 204, body, true, origin, 30);
  await call("POST", 429, body, true, origin, 31);
});
