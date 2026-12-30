import { expect, it } from "bun:test";
import { GET as game, POST as decide } from "../../../src/routes/api/staff/games/[slug]/+server.ts";
import { GET as reports, POST as resolve } from "../../../src/routes/api/staff/reports/[slug]/+server.ts";
import { POST as take } from "../../../src/routes/api/staff/reports/+server.ts";
import { POST as onPage } from "../../../src/routes/api/staff/reports/page/[handle]/+server.ts";
import { DELETE, GET } from "../../../src/routes/api/games/[slug]/report/+server.ts";
import { GAME_PARTS, NOTE_LETTERS, SOMETHING_ELSE } from "../../../src/features/checks/checks.browser.ts";
import { DECIDE_GAME_BYTES } from "../../../src/features/staff/staff.ts";
import { age, goBack, momentOf, monthOf, waited } from "../../../src/features/staff/views.ts";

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
    const read = handler === game || handler === reports,
      ours = read || handler === decide || handler === resolve;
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
  const press = async (
    body: string,
    job = "checker",
    type = "application/json",
    handler: typeof decide | typeof resolve = decide,
  ) => {
    const request = new Request(url, { method: "POST", body, headers: { origin: url.origin, "content-type": type } });
    const response = await handler({
      request,
      url,
      params: { slug: "a-game" },
      locals: { root: {}, viewer: { userId: "any" }, staff: { userId: "any", job, ticks: [] } },
    } as never);
    expect([await response.text(), response.headers.get("cache-control")]).toEqual(["", "private, no-store"]);
    return response.status;
  };
  expect(await press("{}", "checker", "text/plain")).toBe(415);
  expect(await press(JSON.stringify({ do: "x".repeat(8192) }), "checker", "application/json", resolve)).toBe(413);
  expect(await press(JSON.stringify({ do: "x".repeat(DECIDE_GAME_BYTES) }))).toBe(413);
  for (const body of ["", "{", "[]", "null", '"accept"']) expect(await press(body)).toBe(400);
  // Someone without the power hears nothing about the body.
  for (const [body, type] of [
    ["{}", "text/plain"],
    ["{", "application/json"],
  ] as const)
    expect(await press(body, "help", type)).toBe(404);
});

it("answers a page address that can't be one, and a report nobody can take, before opening the database", async () => {
  const press = async (handler: typeof take | typeof onPage, params: object, body: object, job = "checker") => {
    const request = new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin: url.origin, "content-type": "application/json" },
    });
    const response = await handler({
      request,
      url,
      params,
      locals: { root: {}, viewer: { userId: "any" }, staff: { userId: "any", job, ticks: [] } },
    } as never);
    expect([await response.text(), response.headers.get("cache-control")]).toEqual(["", "private, no-store"]);
    return response.status;
  };
  const page = { do: "take-down", version: "v", reason: "copied" };
  for (const handle of ["x\0x", "-bad", "a".repeat(41), "Upper"])
    expect(await press(onPage, { handle }, page), handle).toBe(404);
  for (const body of [
    {},
    { ...page, version: 1 },
    { ...page, reason: "ugly" },
    { ...page, reason: undefined },
    { ...page, do: "hide" },
    { ...page, why: 1 },
    { ...page, why: "x\0" },
    { ...page, why: "x".repeat(NOTE_LETTERS + 1) },
  ])
    expect(await press(onPage, { handle: "fern" }, body), JSON.stringify(body)).toBe(400);
  for (const body of [{}, { kind: "page" }, { kind: 1, id: "fern" }]) expect(await press(take, {}, body)).toBe(400);
  // Someone without the power hears nothing about either.
  expect([await press(onPage, { handle: "fern" }, {}, "help"), await press(take, {}, {}, "help")]).toEqual([404, 404]);
});

it("takes the fullest Send it back form there can be, in any script", () => {
  for (const letter of ["a", "é", "字", "😀", '"', "\u0001"]) {
    const note = letter.repeat(NOTE_LETTERS);
    const form = {
      do: "send-back",
      version: "f".repeat(64),
      reason: note,
      parts: GAME_PARTS.map(part => ({ part, reason: SOMETHING_ELSE, note })),
    };
    expect(new TextEncoder().encode(JSON.stringify(form)).length, letter).toBeLessThanOrEqual(DECIDE_GAME_BYTES);
  }
});

it("shows the wait relative to the queue snapshot", () => {
  const since = "2026-12-10T10:00Z";
  expect(waited(since, Date.parse("2026-12-12T10:00Z"), "en")).toBe("2 days ago");
  expect(waited(since, Date.parse("2026-12-10T11:59Z"), "en")).toBe("1 hour ago");
  // Days are Chicago's, so the evening before last is not yesterday, however few hours ago it was.
  const ago = (at: string, now: string) => waited(at, Date.parse(now), "en");
  expect([
    ago("2026-12-22T03:00Z", "2026-12-23T23:00Z"),
    ago("2026-12-22T07:00Z", "2026-12-23T23:00Z"),
    ago("2026-12-23T04:00Z", "2026-12-23T23:00Z"),
  ]).toEqual(["2 days ago", "yesterday", "19 hours ago"]);
  // The day the clocks go back has 25 hours.
  expect(ago("2026-11-01T05:00Z", "2026-11-02T05:30Z")).toBe("24 hours ago");
  const wait = (at: string) => age(since, Date.parse(at), "en");
  expect([
    wait("2026-12-12T09:59Z"),
    wait("2026-12-10T12:00Z"),
    wait("2026-12-10T10:05Z"),
    wait(since),
    wait("2026-12-10T09:00Z"),
  ]).toEqual(["1 day", "2 hours", "5 minutes", "1 minute", "1 minute"]);
});

it("says a moment and a month as they were in Chicago", () => {
  expect(momentOf("2026-12-24T05:15:00Z", "en").replaceAll("\u202f", " ")).toBe("December 23, 2026 at 11:15 PM CST");
  expect(monthOf("2027-01-01T05:00:00Z", "en")).toBe("December 2026");
});

it("goes back to the staff page before this one, and to the room when there is none", () => {
  const world = globalThis as Record<string, unknown>,
    was = ["navigation", "history", "location"].map(
      name => [name, Object.getOwnPropertyDescriptor(world, name)] as const,
    );
  const from = (...before: string[]) => {
    let went = "";
    const entries = [...before, "/staff/reports/look-again"].map(path => ({ url: "https://example.test" + path }));
    for (const [name, value] of Object.entries({
      navigation: before[0] === "?" ? undefined : { currentEntry: { index: before.length }, entries: () => entries },
      history: {
        back: () => {
          went = "back";
        },
      },
      location: {
        assign: (path: string) => {
          went = path;
        },
      },
    }))
      Object.defineProperty(world, name, { value, configurable: true, writable: true });
    goBack("/staff/reports");
    return went;
  };
  try {
    expect([from("/staff/safety"), from("/g/tide", "/staff/ai?show=calls")]).toEqual(["back", "back"]);
    // Nothing before it, the sign-in, a page for members, one that only looks like staff's, and a browser that can't say.
    for (const before of [
      [],
      ["/staff/safety", "/staff/sign-in"],
      ["/staff/safety", "/g/tide"],
      ["/staffing/x"],
      ["?"],
    ])
      expect(from(...before), before.join()).toBe("/staff/reports");
  } finally {
    for (const [name, property] of was)
      if (property) Object.defineProperty(world, name, property);
      else delete world[name];
  }
});
