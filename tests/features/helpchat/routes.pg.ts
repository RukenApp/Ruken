import { afterAll, beforeAll, expect, it } from "bun:test";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeHelper } from "../../../src/lib/server/helper.ts";
import { POST as start } from "../../../src/routes/api/ruken/+server.ts";
import { POST as write } from "../../../src/routes/api/ruken/[chat=id]/+server.ts";
import { POST as answer } from "../../../src/routes/api/ruken/[chat=id]/answer/+server.ts";
import { PUT as state } from "../../../src/routes/api/ruken/[chat=id]/state/+server.ts";
import { POST as report } from "../../../src/routes/api/ruken/messages/[message=id]/report/+server.ts";
import { load as open } from "../../../src/routes/inbox/ruken/+page.server.ts";
import { load as read } from "../../../src/routes/inbox/ruken/[chat=id]/+page.server.ts";
import { POST as job } from "../../../src/routes/jobs/help-chats/+server.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The addresses of the help chat: who each lets in, in the order it asks, and what it answers.
let database: TestDatabase;
const db = () => database.prisma,
  handle = databasePerRequest(
    () => database.prisma,
    () => {},
  ),
  origin = "https://ruken.test";
beforeAll(async () => {
  database = await startTestDatabase();
  await db().user.createMany({
    data: ["mia", "kai"].map(id => ({
      id,
      name: id,
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2000-01-01"),
    })),
  });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

interface Sent {
  body?: unknown;
  who?: string | null;
  from?: string;
  production?: boolean;
  params?: Record<string, string>;
  key?: string;
  headers?: Record<string, string>;
}
/** What an address answers. A page's redirect or error is read as the answer Kit makes of it. */
async function at(
  route: unknown,
  {
    body,
    who = "mia",
    from = origin,
    production = false,
    params = {},
    key = crypto.randomUUID(),
    headers = {},
  }: Sent = {},
): Promise<Response> {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      headers: { origin: from, "content-type": "application/json", "Idempotency-Key": key, ...headers },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  const locals = {
    viewer: who && { userId: who, ageBand: "adult", isMember: false },
    root: { helper: createFakeHelper(), auth: { production }, jobs: { secret: "the jobs secret" } },
  };
  return handle({
    event: {} as never,
    resolve: async () => {
      try {
        const said = await (route as (event: object) => Promise<unknown>)({
          request,
          url,
          params,
          locals,
          cookies: { get() {} },
          setHeaders() {},
          parent: async () => ({ languages: ["en"] }),
        });
        return said instanceof Response ? said : Response.json(said);
      } catch (cause) {
        const { status, location } = cause as { status?: number; location?: string };
        if (!status) throw cause;
        return new Response(null, { status, headers: location ? { location } : {} });
      }
    },
  });
}

const chat = "a".repeat(24),
  all = { start, write, answer, state, report };
it.each(Object.entries(all))(
  "%s refuses another site, then says nothing is here while it is shut, then asks who it is",
  async (_, route) => {
    const params = { chat, message: chat },
      body = {};
    expect(
      (await at(route, { params, body, from: "https://elsewhere.test", production: true, who: null })).status,
    ).toBe(403);
    expect((await at(route, { params, body, production: true, who: null })).status).toBe(404);
    expect((await at(route, { params, body, who: null })).status).toBe(401);
    expect(await db().rukenChat.count()).toBe(0);
  },
);

it("shuts both pages in production, and sends a visitor to sign in and back", async () => {
  expect([
    (await at(open, { production: true })).status,
    (await at(read, { production: true, params: { chat } })).status,
  ]).toEqual([404, 404]);
  expect((await at(open, { who: null })).headers.get("location")).toBe("/sign-in?next=%2Finbox%2Fruken");
  expect((await at(read, { who: null, params: { chat } })).headers.get("location")).toBe(
    "/sign-in?next=" + encodeURIComponent("/inbox/ruken/" + chat),
  );
  expect((await at(read, { params: { chat } })).status).toBe(404);
});

it("takes only words, up to 1,000 of their letters", async () => {
  for (const body of [
    {},
    { words: "" },
    { words: "  " },
    { words: 5 },
    { words: "a".repeat(1001) },
    { words: "Hi", more: 1 },
    { words: "a\0b" },
  ])
    expect((await at(start, { body })).status, JSON.stringify(body).slice(0, 40)).toBe(400);
  expect(await db().rukenChat.count()).toBe(0);
});

it("goes from the first question to an answer, a report and a person", async () => {
  const first = await at(start, { body: { words: "My code never came" } });
  expect(first.status).toBe(201);
  const { thread } = (await first.json()) as { thread: string },
    params = { chat: thread };
  // The Ask Ruken button leads to the chat that is open.
  expect((await at(open)).headers.get("location")).toBe("/inbox/ruken/" + thread);
  expect((await at(answer, { params })).status).toBe(200);
  const seen = async (who = "mia") => at(read, { params, who });
  const { chat: page } = (await (await seen()).json()) as { chat: { messages: { id: string; from: string }[] } };
  expect(page.messages.map(({ from }) => from)).toEqual(["member", "helper"]);
  // Nobody else can read it, write in it, end it or report in it.
  const said = page.messages[1]!.id,
    reported = { reason: "other", note: "It is wrong" };
  expect([
    (await seen("kai")).status,
    (await at(write, { params, who: "kai", body: { words: "Hi" } })).status,
    (await at(state, { params, who: "kai", body: { state: "fixed" } })).status,
    (await at(report, { params: { message: said }, who: "kai", body: reported })).status,
  ]).toEqual([404, 404, 404, 404]);
  for (const body of [{}, { state: "waiting" }, { state: "fixed", more: 1 }])
    expect((await at(state, { params, body })).status).toBe(400);
  expect((await at(report, { params: { message: said }, body: { reason: "nonsense" } })).status).toBe(400);
  expect((await at(report, { params: { message: said }, body: reported })).status).toBeLessThan(300);
  expect(await db().rukenChat.findUnique({ where: { id: thread } })).toMatchObject({ state: "waiting", why: "report" });
  expect((await at(write, { params, body: { words: "Thanks" } })).status).toBe(201);
  expect((await at(state, { params, body: { state: "fixed" } })).status).toBe(200);
  expect((await at(write, { params, body: { words: "One more" } })).status).toBe(409);
});

it("sweeps only for the job, even while the chat is shut", async () => {
  await db().rukenChat.updateMany({ data: { lastAt: new Date("2020-01-01") } });
  expect((await at(job, { production: true })).status).toBe(404);
  expect(await db().rukenChat.count()).toBe(1);
  expect((await at(job, { production: true, headers: { authorization: "Bearer the jobs secret" } })).status).toBe(200);
  expect(await db().rukenChat.count()).toBe(0);
});
