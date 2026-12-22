import { expect, it } from "bun:test";
import { GET as game, POST as decide } from "../../../src/routes/api/staff/games/[slug]/+server.ts";
import { GET as reports, POST as resolve } from "../../../src/routes/api/staff/reports/[slug]/+server.ts";
import { DELETE, GET } from "../../../src/routes/api/games/[slug]/report/+server.ts";
import { waited } from "../../../src/features/staff/views.ts";

const url = new URL("https://example.test");
it("checks the exact origin before the session for staff decisions and withdrawals", async () => {
  for (const handler of [decide, resolve, DELETE]) {
    for (const origin of ["", "https://other.test"]) {
      const request = new Request(url, { method: "POST", headers: origin ? { origin } : {} });
      const response = await handler({ request, url } as never);
      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  }
});

it("hides staff routes and rejects malformed game addresses before opening the database", async () => {
  for (const handler of [game, reports, decide, resolve, GET, DELETE]) {
    const request = new Request(url, { headers: { origin: url.origin } });
    for (const slug of ["x\0x", "-bad", "bad--slug", "a".repeat(41), "Upper"]) {
      const response = await handler({ request, url, params: { slug }, locals: { viewer: { userId: "any" }, staff: { userId: "any" } } } as never);
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    const result = await handler({ request, url, params: { slug: "a-game" }, locals: { viewer: null, staff: null } } as never);
    expect(result.status).toBe([GET, DELETE].includes(handler as typeof GET) ? 401 : 404);
  }
});

it("shows the wait relative to the queue snapshot", () => {
  const since = "2026-12-10T10:00Z";
  expect(waited(since, Date.parse("2026-12-12T10:00Z"), "en")).toBe("2 days ago");
  expect(waited(since, Date.parse("2026-12-10T11:59Z"), "en")).toBe("1 hour ago");
});
