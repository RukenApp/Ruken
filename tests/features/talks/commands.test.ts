import { expect, it } from "bun:test";
import { mayPost, readTopic, readReply, readEdit, readReport } from "../../../src/features/talks/talks.ts";
import * as list from "../../../src/routes/api/games/[slug]/talks/+server.ts";
import * as talk from "../../../src/routes/api/talks/[talk=id]/+server.ts";
import * as replies from "../../../src/routes/api/talks/[talk=id]/replies/+server.ts";
import * as reply from "../../../src/routes/api/replies/[reply=id]/+server.ts";
import * as talkLike from "../../../src/routes/api/talks/[talk=id]/like/+server.ts";
import * as replyLike from "../../../src/routes/api/replies/[reply=id]/like/+server.ts";
import * as talkReport from "../../../src/routes/api/talks/[talk=id]/report/+server.ts";
import * as replyReport from "../../../src/routes/api/replies/[reply=id]/report/+server.ts";

const writes = [
  list.POST,
  talk.PUT,
  replies.POST,
  reply.PUT,
  talkLike.PUT,
  replyLike.PUT,
  talkReport.PUT,
  replyReport.PUT,
];
const deletes = [talk.DELETE, reply.DELETE, talkReport.DELETE, replyReport.DELETE];
const url = new URL("https://example.test");
const viewer = { userId: "one", ageBand: "adult" };
const params = { slug: "test-orbit-hop", talk: "t".repeat(24), reply: "r".repeat(24) };
const locals = { viewer };
type Handler = (event: never) => Response | Promise<Response>;

async function check(handler: Handler, status: number, request: Request, overrides = {}) {
  const response = await handler({ request, url, params, locals, ...overrides } as never);
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.text()).toBe("");
}

it("guards every command before opening the database and never consumes DELETE bodies", async () => {
  for (const handler of [...writes, ...deletes]) {
    const method = deletes.includes(handler as typeof talk.DELETE) ? "DELETE" : "PUT";
    const headers = { origin: url.origin };
    const request = new Request(url, { method, headers, body: "x" });
    for (const origin of ["", "https://other.test"]) {
      await check(handler, 403, new Request(url, { method, headers: { origin } }), { locals: {} });
    }
    await check(handler, 401, request, { locals: {} });
    await check(handler, 404, request, { params: { slug: "!", talk: "!", reply: "!" } });
    if (method === "DELETE") {
      await check(handler, 400, request);
      expect(request.bodyUsed).toBe(false);
      continue;
    }
    await check(handler, 415, request);
    for (const [body, status] of [
      ["x".repeat(8193), 413],
      ["{", 400],
      ["{}", 400],
      ['{"on":true}', 400],
    ] as const) {
      await check(
        handler,
        status,
        new Request(url, { method, body, headers: { ...headers, "content-type": "application/json" } }),
      );
    }
  }
});

it("rejects invalid public addresses and paging inputs without querying", async () => {
  for (const handler of [list.GET, talk.GET, replies.GET]) {
    await check(handler, 404, new Request(url), { params: { slug: "!", talk: "!" } });
  }
  for (const handler of [list.GET, replies.GET]) {
    await check(handler, 400, new Request(url), { url: new URL("?cursor=!!", url) });
  }
  await check(list.GET, 400, new Request(url), { url: new URL("?sort=top", url) });
  await check(replies.GET, 400, new Request(url), { url: new URL("?under=x", url) });
});

it("counts characters, validates exact fields and distinguishes any counted play from none", () => {
  expect(mayPost(false, 0)).toBe(false);
  expect(mayPost(true, 0)).toBe(true);
  expect(mayPost(false, 1)).toBe(true);
  const title = "🌱".repeat(80),
    words = "x".repeat(2000);
  expect(readTopic({ title, body: words })).toEqual({ title, body: words });
  for (const bad of [" ", title + "a", "\0", "\ud800"]) expect(readTopic({ title: bad, body: null })).toBeNull();
  for (const bad of ["", words + "a", 42]) {
    expect(readTopic({ title, body: bad })).toBeNull();
    expect(readReply({ words: bad, under: null })).toBeNull();
  }
  expect(readReply({ words, under: "bad" })).toBeNull();
  expect(readEdit({ words, under: null })).toBeNull();
  expect(readReport({ reason: "private_info", note: "a".repeat(500) })).toBeTruthy();
  expect(readReport({ reason: "other", note: "a".repeat(501) })).toBeNull();
  expect(readReport({ reason: "ads", note: null })).toBeNull();
});

it("treats blank report notes as absent and rejects invalid characters surrounded by spaces", () => {
  expect(readReport({ reason: "other", note: "   " })).toEqual({ reason: "other", note: null });
  for (const note of [" \0 ", " \ud800 ", " \udfff "]) {
    expect(readReport({ reason: "other", note })).toBeNull();
  }
});
