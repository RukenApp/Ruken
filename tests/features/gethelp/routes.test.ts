import { expect, it, mock } from "bun:test";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";

mock.module(
  "../../../src/lib/server/generated/prisma/client.ts",
  () => import("../../support/generated/prisma/client.ts"),
);
const { POST: report } = await import("../../../src/routes/api/help/messages/[message=id]/report/+server.ts");
const { POST: decide } = await import("../../../src/routes/api/staff/help/[message=id]/+server.ts");
const { POST: ask } = await import("../../../src/routes/api/games/[slug]/help/+server.ts");
const { POST: write } = await import("../../../src/routes/api/help/[thread=id]/messages/+server.ts");
const { PUT: change } = await import("../../../src/routes/api/help/[thread=id]/state/+server.ts");
const { GET: studio } = await import("../../../src/routes/api/inbox/studio/+server.ts");
const browser = [
  (await import("../../../src/routes/api/make/[game]/help/+server.ts")).GET,
  (await import("../../../src/routes/api/make/[game]/help/[thread=id]/+server.ts")).GET,
  (await import("../../../src/routes/api/make/[game]/help/[thread=id]/messages/+server.ts")).POST,
] as const;
const { POST: makerReport } =
  await import("../../../src/routes/api/make/[game]/help/[thread=id]/messages/[message=id]/report/+server.ts");
const { POST: tokenReport } =
  await import("../../../src/routes/api/v1/games/[game]/help/[thread]/messages/[message]/report/+server.ts");
const token = [
  (await import("../../../src/routes/api/v1/games/[game]/help/+server.ts")).GET,
  (await import("../../../src/routes/api/v1/games/[game]/help/[thread]/+server.ts")).GET,
  (await import("../../../src/routes/api/v1/games/[game]/help/[thread]/messages/+server.ts")).POST,
] as const;
const origin = "https://example.test";
const thread = "a".repeat(24);
const question = { topic: "save", words: "Help" };
const message = { words: "More" };
const fix = { state: "fixed" };
/** With no checker, nothing is looked at. */
const root = { auth: {}, looker: { name: "off" }, runInBackground() {} };

function fixture() {
  const options = {
    staff: false,
    hidden: false,
    fromMaker: true,
    asker: "one",
    visible: true,
    own: false,
    existing: false,
    fixed: false,
    streak: 0,
    limited: "",
  };
  const receipts = new Map<string, { kind: string; fingerprint: string; result?: unknown }>();
  let pending = "";
  const row = {
    id: thread,
    user: { name: "Ava" },
    topic: "save",
    messages: [{ fromMaker: false, words: "Lost" }],
    game: { slug: "pond", name: "Pond", maker: { name: "Person", makerPage: { name: "Studio" } } },
  };
  const db = {
    staffAssignment: { findMany: () => (options.staff ? [{ role: "moderator" }] : []) },
    helpReport: { upsert() {}, findMany: () => [{ userId: "player", user: { status: "active" } }], deleteMany() {} },
    reportOutcome: { createMany() {} },
    staffRecord: { create() {} },
    moderationNotice: { create() {} },
    staffSession: { findFirst: () => (options.staff ? { memberSessionId: "member", user: { staffTicks: [] } } : null) },
    user: { count: () => 0, findMany: () => [{ id: "player" }], findUniqueOrThrow: () => row.game.maker },
    studioMember: { findMany: () => [] },
    computerKey: {
      findUnique: () => ({ userId: "one", user: { status: "active", holds: [] }, lastUsedAt: new Date() }),
    },
    game: {
      findFirst: () =>
        options.visible
          ? { id: "game", helpThreads: [{ ...row, state: "open" }], makerUserId: options.own ? "one" : "maker" }
          : null,
    },
    commandReceipt: {
      findUnique: ({ where }: { where: { userId_id: { id: string } } }) => receipts.get(where.userId_id.id),
      update({ data }: { data: { result: unknown } }) {
        receipts.get(pending)!.result = data.result;
      },
    },
    $executeRaw(_: unknown, user: string, id: string, kind: string, fingerprint: string) {
      pending = id;
      receipts.set(id, { kind, fingerprint });
      return 1;
    },
    $queryRaw(query: TemplateStringsArray, uuid: string, key: string, by: number, lastRequest: bigint) {
      if (Array.isArray(query) && query[0]?.includes("RateLimit"))
        return [{ count: options.limited === key ? 500 : 1, lastRequest }];
      if (Array.isArray(query) && query[0]?.includes('"Session"')) return [{ id: "member" }];
      if (Array.isArray(query) && query[0]?.includes("INSERT")) return options.existing ? [] : [{ id: thread }];
      return [];
    },
    async $transaction(run: (tx: unknown) => Promise<unknown>) {
      try {
        return await run(db);
      } catch (error) {
        receipts.delete(pending);
        throw error;
      }
    },
    helpThread: {
      findFirstOrThrow: () => ({ id: thread }),
      findFirst: ({ where }: { where: { state?: string } }) =>
        where.state
          ? options.existing
            ? { id: thread }
            : null
          : options.visible
            ? { ...row, state: options.fixed ? "fixed" : "open", gameId: "game" }
            : null,
      update() {},
    },
    helpMessage: {
      update() {},
      findUnique: () => ({ userId: "maker", reports: [] }),
      findFirst: ({
        where,
      }: {
        where: { fromMaker?: boolean; hiddenAt: null; thread?: { userId?: string; game: { makerUserId?: string } } };
      }) =>
        (where.fromMaker ?? options.fromMaker) === options.fromMaker &&
        where.hiddenAt === null &&
        !options.hidden &&
        (!where.thread || (options.visible && (where.thread.userId ?? where.thread.game.makerUserId) === options.asker))
          ? { id: thread, userId: "maker", user: { status: "active" }, fromMaker: options.fromMaker, reports: [] }
          : null,
      create: () => ({ id: "message" }),
      findMany: () => Array.from({ length: options.streak }, () => ({ fromMaker: false })),
    },
  };
  const handle = databasePerRequest(
    () => db as unknown as PrismaClient,
    () => {},
  );
  async function call(
    handler: typeof report | typeof decide | typeof ask | typeof write | typeof change,
    status: number,
    input: object | string,
    {
      key = String(crypto.randomUUID()),
      signedIn = true,
      from = origin,
      type = "application/json",
      slug = "test-orbit-hop",
    } = {},
  ) {
    const url = new URL("/", origin);
    const request = new Request(url, {
      method: handler === change ? "PUT" : "POST",
      body: typeof input === "string" ? input : JSON.stringify(input),
      headers: { "content-type": type, origin: from, "Idempotency-Key": key },
    });
    const event = {
      url,
      request,
      params: { slug, thread, message: thread },
      locals: {
        root,
        viewer: signedIn ? { userId: "one", ageBand: "adult" } : null,
        staff: signedIn && options.staff ? { userId: "one", job: "checker", ticks: [] } : null,
      },
    } as never;
    const response = await handle({ event, resolve: async () => handler(event) });
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    const body = await response.text();
    if (status >= 400 && status !== 409) expect(body).toBe("");
    return body ? JSON.parse(body) : null;
  }
  return { call, options, handle, receipts };
}

it("guards all three commands and rejects malformed or inaccessible targets", async () => {
  const { call, options } = fixture();
  for (const [handler, body] of [
    [ask, question],
    [write, message],
    [change, fix],
  ] as const) {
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

it("lists, reads and answers alike through the maker and token endpoints", async () => {
  for (const handlers of [browser, token]) {
    const { handle, options, receipts } = fixture();
    const key = crypto.randomUUID();
    async function run(
      index: 0 | 1 | 2,
      status: number,
      { from = index === 2 ? origin : "", target = thread, id = key, signedIn = true, input = message } = {},
    ) {
      const url = new URL("/", origin);
      const request = new Request(url, {
        method: index === 2 ? "POST" : "GET",
        body: index === 2 ? JSON.stringify(input) : undefined,
        headers: {
          ...(from && { origin: from }),
          "content-type": "application/json",
          authorization: "Bearer rk_" + "a".repeat(52),
          "Idempotency-Key": id,
        },
      });
      const event = {
        request,
        url,
        params: { game: "pond", thread: index ? target : undefined },
        locals: { viewer: signedIn ? { userId: "one" } : null, root },
      } as never;
      const response = await handle({ event, resolve: async () => handlers[index](event) });
      expect(response.status).toBe(status);
      if (handlers === browser || status < 300) expect(response.headers.get("cache-control")).toBe("private, no-store");
      if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
      if (handlers === token && status >= 400) {
        expect(response.headers.get("content-type")).toContain("application/json");
        expect(await response.json()).toEqual({ problem: expect.stringMatching(/\S/) });
        return;
      }
      const body = await response.text();
      if (status >= 400) expect(body).toBe("");
      return body ? JSON.parse(body) : null;
    }
    if (handlers === browser) {
      for (const i of [0, 1, 2] as const) {
        await run(i, 403, { from: "https://elsewhere.test" });
        await run(i, 401, { signedIn: false });
      }
      await run(2, 403, { from: "" });
    }
    await run(1, 404, { target: "!" });
    await run(2, 400, { input: { words: " " } });
    expect(await run(0, 200)).toMatchObject({ threads: [{ id: thread, player: "Ava", quote: "Lost" }] });
    expect(await run(1, 200)).toMatchObject({ id: thread, player: "Ava", studio: "Studio" });
    expect(await run(2, 201)).toEqual({ message: "message" });
    expect(receipts.get(key)).toMatchObject({ kind: "help-answer", result: { messageId: "message" } });
    await run(2, 409, { input: { words: "Changed" } });
    options.fixed = true;
    await run(2, 409, { id: crypto.randomUUID() });
    options.fixed = false;
    options.limited = "api:help:answer:one";
    expect(await run(2, 201)).toEqual({ message: "message" });
    await run(2, 429, { id: crypto.randomUUID() });
    options.visible = false;
    for (const i of [0, 1, 2] as const) await run(i, 404);
  }
});

it("guards Studio inbox reads, validates filters and returns the retry delay", async () => {
  const { handle, options } = fixture();
  async function read(status: number, query = "", signedIn = true) {
    const url = new URL("/api/inbox/studio" + query, origin);
    const event = {
      url,
      request: new Request(url),
      locals: { viewer: signedIn ? { userId: "one" } : null, root },
    } as never;
    const response = await handle({ event, resolve: async () => studio(event) });
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    if (status === 200) expect(await response.json()).toMatchObject({ studio: "Studio", rows: [] });
  }
  await read(401, "", false);
  await read(400, "?show=bad");
  await read(400, "?before=bad");
  await read(200);
  options.limited = "api:inbox:read:one";
  await read(429);
});

it("keeps help reports and staff decisions private, strict and replayable", async () => {
  const { call, options, receipts } = fixture();
  const down = { decision: "take_down", reason: "spam" },
    leave = { decision: "leave" };
  const input = { reason: "scam", note: "  Hello  " };
  await call(decide, 404, "{}");
  options.staff = true;
  for (const [handler, body, kind, result, bucket] of [
    [report, input, "help-report", { reported: true }, "api:report:hour:one"],
    [decide, down, "help-decide", { hidden: true }, "api:actions:one"],
  ] as const) {
    for (const from of ["", "https://other.test"]) await call(handler, 403, body, { from, signedIn: false });
    await call(handler, handler === report ? 401 : 404, body, { signedIn: false });
    await call(handler, 415, body, { type: "text/plain" });
    await call(handler, 413, " ".repeat(8193));
    await call(handler, 400, body, { key: "bad" });
    for (const invalid of ["{", "[]", {}, { ...body, extra: true }, { ...body, reason: "bad" }])
      await call(handler, 400, invalid);
    options.hidden = true;
    await call(handler, 404, body);
    options.hidden = false;
    if (handler === report) {
      options.fromMaker = false;
      await call(handler, 404, body);
      options.fromMaker = true;
    }
    const key = crypto.randomUUID();
    expect(await call(handler, 200, body, { key })).toEqual(result);
    expect(receipts.get(key)).toMatchObject({ kind, result });
    options.limited = bucket;
    expect(await call(handler, 200, body, { key })).toEqual(result);
    expect(await call(handler, 409, { ...body, reason: "other" }, { key })).toBeNull();
    await call(handler, 429, body);
    options.limited = "";
  }
  for (const note of [false, {}, "\0", "😀".repeat(501)]) await call(report, 400, { ...input, note });
  await call(report, 200, { ...input, note: "😀".repeat(500) });
  for (const invalid of [
    { decision: "take_down" },
    { decision: "remove" },
    { ...leave, reason: null },
    { ...leave, reason: "spam" },
  ])
    await call(decide, 400, invalid);
  expect(await call(decide, 200, leave)).toEqual({ hidden: false });
  options.asker = "other";
  await call(report, 404, input);
  options.asker = "one";
  options.visible = false;
  await call(report, 404, input);
});

it("takes a maker's report alike through the maker and token endpoints", async () => {
  const input = { reason: "hateful", note: " Rude " };
  for (const handler of [makerReport, tokenReport]) {
    const { handle, options, receipts } = fixture();
    options.fromMaker = false;
    async function run(
      status: number,
      { body = input as object, from = origin, signedIn = true, id = String(crypto.randomUUID()), params = {} } = {},
    ) {
      const url = new URL("/", origin),
        request = new Request(url, {
          method: "POST",
          body: JSON.stringify(body),
          headers: {
            ...(from && { origin: from }),
            "content-type": "application/json",
            authorization: "Bearer rk_" + "a".repeat(52),
            "Idempotency-Key": id,
          },
        });
      const event = {
        request,
        url,
        params: { game: "pond", thread, message: thread, ...params },
        locals: { viewer: signedIn ? { userId: "one" } : null, root },
      } as never;
      const response = await handle({ event, resolve: async () => handler(event as never) }),
        said = await response.text();
      expect(response.status).toBe(status);
      if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
      if (status < 300) expect(JSON.parse(said)).toEqual({ reported: true });
      else if (handler === tokenReport) expect(JSON.parse(said)).toEqual({ problem: expect.stringMatching(/\S/) });
      else expect(said).toBe("");
      if (handler === makerReport || status < 300)
        expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    if (handler === makerReport) {
      for (const from of ["", "https://elsewhere.test"]) await run(403, { from, signedIn: false });
      await run(401, { signedIn: false });
    } else for (const params of [{ message: "!" }, { thread: "!" }]) await run(404, { params });
    await run(404, { params: { game: "!" } });
    for (const body of [{}, { reason: "bad" }, { ...input, words: "Hello" }, { ...input, note: "😀".repeat(501) }])
      await run(400, { body });
    const id = crypto.randomUUID();
    await run(200, { id });
    expect(receipts.get(id)).toMatchObject({ kind: "help-report", result: { reported: true } });
    options.limited = "api:report:hour:one";
    await run(200, { id });
    await run(409, { id, body: { reason: "spam" } });
    await run(429);
    options.limited = "";
    await run(200, { body: { reason: "spam" } });
    options.fromMaker = true;
    await run(404);
    options.fromMaker = false;
    options.asker = "other";
    await run(404);
  }
});
