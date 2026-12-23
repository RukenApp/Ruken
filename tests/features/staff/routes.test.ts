import { expect, it } from "bun:test";
import { GET as game, POST as decide } from "../../../src/routes/api/staff/games/[slug]/+server.ts";
import { GET as reports, POST as resolve } from "../../../src/routes/api/staff/reports/[slug]/+server.ts";
import { POST as take } from "../../../src/routes/api/staff/reports/+server.ts";
import { POST as onPage } from "../../../src/routes/api/staff/reports/page/[handle]/+server.ts";
import { DELETE, GET } from "../../../src/routes/api/games/[slug]/report/+server.ts";
import { GAME_PARTS, NOTE_LETTERS, SOMETHING_ELSE } from "../../../src/features/checks/checks.browser.ts";
import { DECIDE_GAME_BYTES } from "../../../src/features/staff/staff.ts";
import { age, waited } from "../../../src/features/staff/views.ts";

const url = new URL("https://example.test");
it("checks the exact origin before the session for staff decisions and withdrawals", async () => {
  for (const handler of [decide, resolve, take, onPage, DELETE]) {
    for (const origin of ["", "https://other.test"]) {
      const request = new Request(url, { method: "POST", headers: origin ? { origin } : {} });
      const response = await handler({ request, url } as never);
      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe(handler === DELETE ? "no-store" : "private, no-store");
    }
  }
});

it("hides staff routes and rejects malformed game addresses before opening the database", async () => {
  const staff = { userId: "any", job: "owner", ticks: [] };
  for (const handler of [game, reports, decide, resolve, GET, DELETE]) {
    const read = handler === game || handler === reports, ours = read || handler === decide || handler === resolve;
    // A read refuses the way a page does, by throwing, and Kit writes the answer.
    const answer = async (params: object, locals: object): Promise<Response> => {
      const request = new Request(url, { headers: { origin: url.origin } });
      try {
        return await handler({ request, url, params, locals } as never);
      } catch (cause) {
        expect(read).toBe(true);
        return new Response(null, { status: (cause as { status: number }).status });
      }
    };
    for (const slug of ["x\0x", "-bad", "bad--slug", "a".repeat(41), "Upper"]) {
      const response = await answer({ slug }, { viewer: { userId: "any" }, staff });
      expect(response.status).toBe(404);
      if (!read) expect(response.headers.get("cache-control")).toBe(ours ? "private, no-store" : "no-store");
    }
    expect((await answer({ slug: "a-game" }, { viewer: null, staff: null })).status).toBe(ours ? 404 : 401);
  }
});

it("a staff press refuses what is not a small JSON object, after the power and before anything is read", async () => {
  const press = async (body: string, job = "checker", type = "application/json", handler: typeof decide | typeof resolve = decide) => {
    const request = new Request(url, { method: "POST", body, headers: { origin: url.origin, "content-type": type } });
    const response = await handler({ request, url, params: { slug: "a-game" },
      locals: { viewer: { userId: "any" }, staff: { userId: "any", job, ticks: [] }, root: {} } } as never);
    expect([await response.text(), response.headers.get("cache-control")]).toEqual(["", "private, no-store"]);
    return response.status;
  };
  expect(await press("{}", "checker", "text/plain")).toBe(415);
  expect(await press(JSON.stringify({ do: "x".repeat(8192) }), "checker", "application/json", resolve)).toBe(413);
  expect(await press(JSON.stringify({ do: "x".repeat(DECIDE_GAME_BYTES) }))).toBe(413);
  for (const body of ["", "{", "[]", "null", '"accept"']) expect(await press(body)).toBe(400);
  // Someone without the power hears nothing about the body.
  for (const [body, type] of [["{}", "text/plain"], ["{", "application/json"]] as const) expect(await press(body, "help", type)).toBe(404);
});

it("answers a page address that can't be one, and a report nobody can take, before opening the database", async () => {
  const press = async (handler: typeof take | typeof onPage, params: object, body: object, job = "checker") => {
    const request = new Request(url, { method: "POST", body: JSON.stringify(body), headers: { origin: url.origin, "content-type": "application/json" } });
    const response = await handler({ request, url, params, locals: { viewer: { userId: "any" }, staff: { userId: "any", job, ticks: [] }, root: {} } } as never);
    expect([await response.text(), response.headers.get("cache-control")]).toEqual(["", "private, no-store"]);
    return response.status;
  };
  const page = { do: "take-down", version: "v", reason: "copied" };
  for (const handle of ["x\0x", "-bad", "a".repeat(41), "Upper"]) expect(await press(onPage, { handle }, page), handle).toBe(404);
  for (const body of [{}, { ...page, version: 1 }, { ...page, reason: "ugly" }, { ...page, reason: undefined }, { ...page, do: "hide" },
    { ...page, why: 1 }, { ...page, why: "x\0" }, { ...page, why: "x".repeat(NOTE_LETTERS + 1) }]) expect(await press(onPage, { handle: "fern" }, body), JSON.stringify(body)).toBe(400);
  for (const body of [{}, { kind: "page" }, { kind: 1, id: "fern" }]) expect(await press(take, {}, body)).toBe(400);
  // Someone without the power hears nothing about either.
  expect([await press(onPage, { handle: "fern" }, {}, "help"), await press(take, {}, {}, "help")]).toEqual([404, 404]);
});

it("takes the fullest Send it back form there can be, in any script", () => {
  for (const letter of ["a", "é", "字", "😀", '"', "\u0001"]) {
    const note = letter.repeat(NOTE_LETTERS);
    const form = { do: "send-back", version: "f".repeat(64), reason: note, parts: GAME_PARTS.map(part => ({ part, reason: SOMETHING_ELSE, note })) };
    expect(new TextEncoder().encode(JSON.stringify(form)).length, letter).toBeLessThanOrEqual(DECIDE_GAME_BYTES);
  }
});

it("shows the wait relative to the queue snapshot", () => {
  const since = "2026-12-10T10:00Z";
  expect(waited(since, Date.parse("2026-12-12T10:00Z"), "en")).toBe("2 days ago");
  expect(waited(since, Date.parse("2026-12-10T11:59Z"), "en")).toBe("1 hour ago");
  const wait = (at: string) => age(since, Date.parse(at), "en");
  expect([wait("2026-12-12T09:59Z"), wait("2026-12-10T12:00Z"), wait("2026-12-10T10:05Z"), wait(since), wait("2026-12-10T09:00Z")])
    .toEqual(["1 day", "2 hours", "5 minutes", "1 minute", "1 minute"]);
});
