import { expect, it } from "bun:test";
import { readPlayReport } from "../../../src/features/kit/kit.ts";
import { POST } from "../../../src/routes/api/play/report/+server.ts";

const url = new URL("https://app.test/api/play/report");
const good = { session: "play", token: "secret", kind: "achievement", code: "coin-keeper" };

it("refuses another origin, a wrong shape, a long one and a signed-out person before it reads a row", async () => {
  const json = "application/json";
  for (const [origin, type, body, status] of [
    [null, json, good, 403], ["https://games.test", json, good, 403], [url.origin, "text/plain", good, 415],
    [url.origin, json, { ...good, code: "Coin" }, 400], [url.origin, json, { ...good, token: "x".repeat(1000) }, 413],
    [url.origin, json, good, 401],
  ] as const) {
    const request = new Request(url, { method: "POST", headers: { "content-type": type, ...(origin && { origin }) }, body: JSON.stringify(body) });
    const response = await POST({ request, url, locals: { viewer: null } } as never);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
});

it("reads a report of one shape only: never a person, a game or a price", () => {
  expect(readPlayReport(good)).toEqual({ session: "play", token: "secret", code: "coin-keeper" });
  for (const wrong of [{ session: 1 }, { session: "a\0" }, { token: null }, { kind: "stat" }, { kind: "purchase" }, { code: "a--b" },
    { code: "a".repeat(41) }, { userId: "someone" }, { gameId: "another" }, { value: 1 }])
    expect(readPlayReport({ ...good, ...wrong }), JSON.stringify(wrong)).toBeNull();
  for (const key of Object.keys(good)) expect(readPlayReport({ ...good, [key]: undefined }), key).toBeNull();
});
