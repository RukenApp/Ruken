import { expect, it, mock } from "bun:test";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";

// Use the same Node client as the request-root tests before loading any Worker SQL helpers.
mock.module(
  "../../../src/lib/server/generated/prisma/client.ts",
  () => import("../../support/generated/prisma/client.ts"),
);
const { GET } = await import("../../../src/routes/api/inbox/+server.ts");
const { POST } = await import("../../../src/routes/api/inbox/seen/+server.ts");

const origin = "https://example.test";
const asOf = "2026-12-20T12:00:00.000Z";

async function call(method: "GET" | "POST", status: number, input = "", signedIn = true, from = origin, count = 1) {
  const url = new URL("/api/inbox" + (method === "GET" ? input : "/seen"), origin);
  const request = new Request(url, {
    method,
    headers: { origin: from, "content-type": "application/json" },
    body: method === "POST" ? input : undefined,
  });
  const viewer = signedIn
    ? {
        userId: "one",
        ageBand: "adult",
        teams: [
          { id: "fern", role: "owner", working: false },
          { id: "frog", role: "numbers", working: true },
        ],
      }
    : null;
  const locals = {
    viewer,
    person: viewer,
    root: { opensAt: null, auth: { production: true } },
  };
  let writes = 0,
    reads = 0;
  const db = {
    $queryRaw(query: TemplateStringsArray | { text: string }, ...args: unknown[]) {
      if ("text" in query) {
        reads++;
        expect(query.text).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/);
        return [];
      }
      if (query[0]?.includes("SELECT 'apart'")) {
        expect(args[0]).toBe("one");
        reads++;
        return [];
      }
      expect(args[1]).toBe(method === "GET" ? "api:inbox:read:one" : "api:inbox:seen:one");
      return [{ count, lastRequest: args[3] }];
    },
    $executeRaw(query: { text: string; values: [string, Date] }) {
      writes++;
      const [user, date] = query.values;
      expect(query.text).toContain('INSERT INTO "InboxState"');
      const { studio } = JSON.parse(input);
      expect(query.text).toContain(studio ? '"studioSeenAt"' : '"seenAt"');
      expect(user).toBe(studio === "fern" ? "fern" : "one");
      expect(date.toISOString()).toBe(asOf);
    },
  };
  const event = { locals, url, request } as never;
  const handle = databasePerRequest(
    () => db as unknown as PrismaClient,
    () => {},
  );
  const response = await handle({ event, resolve: async () => (method === "GET" ? GET : POST)(event) });
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(writes).toBe(status === 204 ? 1 : 0);
  expect(reads).toBe(status === 200 ? 2 : 0);
  if (status === 200)
    expect(await response.json()).toMatchObject({ next: null, rows: [], seenAt: new Date(0).toISOString() });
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
  for (const input of [
    "",
    "{}",
    "null",
    "{",
    '{"asOf":"soon"}',
    JSON.stringify({ asOf, extra: 1 }),
    body + " ".repeat(256),
  ])
    await call("POST", 400, input);
  await call("POST", 204, body, true, origin, 30);
  await call("POST", 429, body, true, origin, 31);
});

const { PUT } = await import("../../../src/routes/api/inbox/alerts/+server.ts");

it("guards alert commands, replays only the same choice and returns private responses", async () => {
  const url = new URL("/api/inbox/alerts", origin);
  const key = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
  let receipt: { kind: string; fingerprint: string; result?: unknown } | undefined;
  let writes = 0,
    hits = 0;
  const db = {
    commandReceipt: {
      findUnique: () => receipt,
      update({ data }: { data: { result: unknown } }) {
        receipt!.result = data.result;
      },
    },
    $queryRaw(_: unknown, uuid: string, limit: string, by: number, lastRequest: bigint) {
      expect(limit).toBe("api:inbox:alerts:one");
      return [{ count: 29 + ++hits, lastRequest }];
    },
    $transaction: (run: (tx: unknown) => Promise<unknown>) => run(db),
    $executeRaw(_: unknown, user: string, id: string, kind: string, fingerprint: string) {
      expect(hits).toBe(1);
      expect([user, id, kind]).toEqual(["one", key, "alert"]);
      receipt = { kind, fingerprint };
      return 1;
    },
    inboxState: {
      upsert() {
        writes++;
      },
    },
  };
  const handle = databasePerRequest(
    () => db as unknown as PrismaClient,
    () => {},
  );
  const valid = JSON.stringify({ kind: "likes", on: true });
  async function put(
    status: number,
    body = valid,
    id = key,
    signedIn = true,
    from = origin,
    type = "application/json",
  ) {
    const request = new Request(url, {
      method: "PUT",
      body,
      headers: { origin: from, "content-type": type, "Idempotency-Key": id },
    });
    const event = { url, request, locals: { viewer: signedIn ? { userId: "one" } : null } } as never;
    const response = await handle({ event, resolve: async () => PUT(event) });
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    if (status === 200) expect(await response.json()).toEqual({ on: true });
    else expect(await response.text()).toBe("");
    if (status === 429) expect(response.headers.get("retry-after")).toBe("60");
  }
  await put(403, "", "", false, "https://other.test");
  await put(401, "", "", false);
  await put(415, valid, key, true, origin, "text/plain");
  await put(413, valid + " ".repeat(8192));
  for (const body of [
    "{",
    "[]",
    "{}",
    '{"kind":"other","on":true}',
    '{"kind":"likes","on":1}',
    '{"kind":"likes","on":true,"x":0}',
  ])
    await put(400, body);
  for (const id of ["", "bad", key.toUpperCase()]) await put(400, valid, id);
  await put(200);
  expect(receipt?.result).toEqual({ on: true });
  await put(200);
  await put(409, '{"kind":"updates","on":true}');
  await put(409, '{"kind":"likes","on":false}');
  expect(writes).toBe(1);
  receipt = undefined;
  await put(429, valid, crypto.randomUUID());
  expect(writes).toBe(1);
});

it("marks the Studio inbox that was read: their own or a studio's they own, whichever they work in by now", async () => {
  for (const studio of ["me", "fern"]) await call("POST", 204, JSON.stringify({ asOf, studio }));
  for (const studio of ["frog", "moss", ""]) await call("POST", 403, JSON.stringify({ asOf, studio }));
  for (const studio of [true, false, null, 1]) await call("POST", 400, JSON.stringify({ asOf, studio }));
  await call("POST", 400, JSON.stringify({ asOf, studio: "me", more: true }));
});
