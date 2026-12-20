import { expect, it, mock } from "bun:test";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";

mock.module("../../../src/lib/server/generated/prisma/client.ts", () => import("../../support/generated/prisma/client.ts"));
const { POST: ask } = await import("../../../src/routes/api/games/[slug]/help/+server.ts");
const { POST: write } = await import("../../../src/routes/api/help/[thread=id]/messages/+server.ts");
const { PUT: change } = await import("../../../src/routes/api/help/[thread=id]/state/+server.ts");
const origin = "https://example.test";
const thread = "a".repeat(24);
const question = { topic: "save", words: "Help" };
const message = { words: "More" };
const fix = { state: "fixed" };

function fixture() {
  const options = { visible: true, own: false, existing: false, fixed: false, streak: 0, limited: "" };
  const receipts = new Map<string, { kind: string; fingerprint: string; result?: unknown }>();
  let pending = "";
  const db = {
    game: { findFirst: () => options.visible ? { id: "game", makerUserId: options.own ? "one" : "maker" } : null },
    commandReceipt: {
      findUnique: ({ where }: { where: { userId_id: { id: string } } }) => receipts.get(where.userId_id.id),
      update({ data }: { data: { result: unknown } }) { receipts.get(pending)!.result = data.result; },
    },
    $executeRaw(_: unknown, user: string, id: string, kind: string, fingerprint: string) {
      pending = id;
      receipts.set(id, { kind, fingerprint });
      return 1;
    },
    $queryRaw(query: TemplateStringsArray, uuid: string, key: string, by: number, lastRequest: bigint) {
      if (query[0]?.includes("RateLimit")) return [{ count: options.limited === key ? 100 : 1, lastRequest }];
      if (query[0]?.includes("INSERT")) return options.existing ? [] : [{ id: thread }];
      return [];
    },
    async $transaction(run: (tx: unknown) => Promise<unknown>) {
      try { return await run(db); } catch (error) { receipts.delete(pending); throw error; }
    },
    helpThread: {
      findFirstOrThrow: () => ({ id: thread }),
      findFirst: ({ where }: { where: { state?: string } }) => where.state ? options.existing ? { id: thread } : null :
        options.visible ? { state: options.fixed ? "fixed" : "open", gameId: "game" } : null,
      update() {},
    },
    helpMessage: {
      create: () => ({ id: "message" }),
      findMany: () => Array.from({ length: options.streak }, () => ({ fromMaker: false })),
    },
  };
  const handle = databasePerRequest(() => db as unknown as PrismaClient, () => {});
  async function call(handler: typeof ask | typeof write | typeof change, status: number, input: object | string,
    { key = String(crypto.randomUUID()), signedIn = true, from = origin, type = "application/json", slug = "test-orbit-hop" } = {}) {
    const url = new URL("/", origin);
    const request = new Request(url, { method: handler === change ? "PUT" : "POST",
      body: typeof input === "string" ? input : JSON.stringify(input),
      headers: { "content-type": type, origin: from, "Idempotency-Key": key } });
    const event = { url, request, params: { slug, thread }, locals: { viewer: signedIn ? { userId: "one", ageBand: "adult" } : null } } as never;
    const response = await handle({ event, resolve: async () => handler(event) });
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    const body = await response.text();
    if (status >= 400 && status !== 409) expect(body).toBe("");
    return body ? JSON.parse(body) : null;
  }
  return { call, options };
}

it("guards all three commands and rejects malformed or inaccessible targets", async () => {
  const { call, options } = fixture();
  for (const [handler, body] of [[ask, question], [write, message], [change, fix]] as const) {
    await call(handler, 403, body, { from: "https://other.test", signedIn: false });
    await call(handler, 401, body, { signedIn: false });
    await call(handler, 415, body, { type: "text/plain" });
    await call(handler, 413, " ".repeat(8193));
    await call(handler, 400, body, { key: "bad" });
    for (const value of ["{", "[]", {}, { ...body, extra: true }]) await call(handler, 400, value);
    options.visible = false;
    await call(handler, 404, body);
    options.visible = true;
  }
  await call(ask, 404, question, { slug: "!" });
  await call(ask, 400, { ...question, topic: "bought" });
  await call(write, 400, { words: " " });
  await call(change, 400, { state: "closed" });
  options.own = true;
  await call(ask, 403, question);
});

it("replays creation and open-thread conflicts, distinct from a bare key clash", async () => {
  const { call, options } = fixture();
  const key = crypto.randomUUID();
  expect(await call(ask, 201, question, { key })).toEqual({ thread });
  options.existing = true;
  const second = crypto.randomUUID();
  expect(await call(ask, 409, question, { key: second })).toEqual({ thread });
  options.existing = false;
  options.limited = "api:help:ask:h:one";
  expect(await call(ask, 201, question, { key })).toEqual({ thread });
  expect(await call(ask, 409, question, { key: second })).toEqual({ thread });
  expect(await call(ask, 409, { ...question, words: "Changed" }, { key })).toBeNull();
  expect(await call(write, 201, message)).toEqual({ message: "message" });
  expect(await call(change, 200, fix)).toEqual({ fixed: true });
  options.fixed = true;
  expect(await call(write, 409, message)).toBeNull();
  expect(await call(change, 200, { state: "open" })).toEqual({ fixed: false });
  options.existing = true;
  expect(await call(change, 409, { state: "open" })).toEqual({ thread });
});

it("replays messages and state changes without quota and rejects changed bodies with a bare 409", async () => {
  for (const [handler, input, changed, status, result, limit] of [
    [write, message, { words: "Changed" }, 201, { message: "message" }, "write"],
    [change, fix, { state: "open" }, 200, { fixed: true }, "state"],
  ] as const) {
    const { call, options } = fixture();
    const key = crypto.randomUUID();
    expect(await call(handler, status, input, { key })).toEqual(result);
    options.limited = "api:help:" + limit + ":one";
    expect(await call(handler, status, input, { key })).toEqual(result);
    expect(await call(handler, 409, changed, { key })).toBeNull();
  }
});

it("limits by member, game and consecutive messages with Retry-After", async () => {
  const { call, options } = fixture();
  for (const key of ["ask:h:one", "ask:d:one", "ask:g:game"]) {
    options.limited = "api:help:" + key;
    await call(ask, 429, question);
  }
  options.limited = "api:help:write:one";
  await call(write, 429, message);
  options.limited = "api:help:state:one";
  await call(change, 429, fix);
  options.streak = 5;
  await call(write, 429, message);
});
