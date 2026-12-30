import { expect, it } from "bun:test";
import { readPlayReport } from "../../../src/features/kit/kit.ts";
import { POST } from "../../../src/routes/api/play/report/+server.ts";

const url = new URL("https://app.test/api/play/report");
const good = { session: "play", token: "secret", kind: "achievement", code: "coin-keeper" } as const;

it("refuses another origin, a wrong shape, a long one and a signed-out person before it reads a row", async () => {
  const json = "application/json";
  for (const [origin, type, body, status] of [
    [null, json, good, 403],
    ["https://games.test", json, good, 403],
    [url.origin, "text/plain", good, 415],
    [url.origin, json, { ...good, code: "Coin" }, 400],
    [url.origin, json, { ...good, token: "x".repeat(3000) }, 413],
    [url.origin, json, good, 401],
  ] as const) {
    const request = new Request(url, {
      method: "POST",
      headers: { "content-type": type, ...(origin && { origin }) },
      body: JSON.stringify(body),
    });
    const response = await POST({ request, url, locals: { viewer: null } } as never);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
});

it("reads a report of one shape only: never a person, a game or a price", () => {
  expect(readPlayReport(good)).toEqual(good);
  for (const wrong of [
    { session: 1 },
    { session: "a\0" },
    { token: null },
    { kind: "signals" },
    { kind: "event" },
    { kind: "purchase" },
    { code: "a--b" },
    { code: "a".repeat(41) },
    { userId: "someone" },
    { gameId: "another" },
    { value: 1 },
  ])
    expect(readPlayReport({ ...good, ...wrong }), JSON.stringify(wrong)).toBeNull();
  for (const key of Object.keys(good)) expect(readPlayReport({ ...good, [key]: undefined }), key).toBeNull();
});

it("reads up to 20 stats and 20 events in one report, and all of it or nothing", () => {
  const play = { session: "play", token: "secret", kind: "signals" },
    none = { stats: {}, events: {} };
  // As it comes: `constructor` is a code like any other.
  const read = (said: object) => readPlayReport(JSON.parse(JSON.stringify({ ...play, ...none, ...said })));
  expect(read({ stats: { constructor: [-1_000_000_000, 7] }, events: { "level-3-done": 1000 } })).toEqual({
    ...play,
    stats: new Map([["constructor", [-1_000_000_000, 7]]]),
    events: new Map([["level-3-done", 1000]]),
  } as never);
  const codes = (count: number, value: unknown) =>
    Object.fromEntries(Array.from({ length: count }, (_, i) => ["code-" + i, value]));
  expect(read({ stats: codes(20, [1, 1]), events: codes(20, 1) })).not.toBeNull();
  for (const wrong of [
    { stats: codes(21, [1, 1]) },
    { events: codes(21, 1) },
    { stats: null },
    { events: [] },
    { stats: { "a--b": [1, 1] } },
    { events: { A: 1 } },
    ...[7, [7], [7, 6], [1, 2, 3], [1.5, 2], [1, "2"], [0, 1_000_000_001], null].map(range => ({
      stats: { best: range },
    })),
    ...[0, -1, 1.5, 1001, "1", null].map(times => ({ events: { done: times } })),
    { analytics: true },
    { day: "2030-01-01" },
    { code: "best" },
  ])
    expect(read(wrong), JSON.stringify(wrong)).toBeNull();
  expect(readPlayReport({ ...play, stats: {} })).toBeNull();
});
