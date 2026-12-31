// What Cloudflare runs (cloudflare/worker.ts): the built app's fetch, the encoder's class, and the cron handler for
// V1's two schedules, with the daily account purge.
import { describe, expect, it, mock } from "bun:test";

import "../support/worker.ts";

const appFetch = mock((request: Request) => new Response(request.url));
mock.module("../../.svelte-kit/cloudflare/_worker.js", () => ({ default: { fetch: appFetch } }));

// Named through a variable so the type check does not follow it into the adapter's build (cloudflare/ is checked by
// these tests, not by the type check, as V1's worker was).
const WORKER = "../../cloudflare/worker.ts";
const worker = (await import(WORKER)) as {
  ClipEncoder: unknown;
  default: {
    fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
    scheduled(controller: { cron: string }, env: unknown, ctx: unknown): Promise<void>;
  };
};

describe("cloudflare/worker.ts", () => {
  it("exports the ClipEncoder class the live Worker's namespace needs", () => {
    expect(typeof worker.ClipEncoder).toBe("function");
  });

  it("forwards requests to the built app and preserves its cache policy", async () => {
    const request = new Request("https://example.org/feed");
    const env = {},
      ctx = {};
    const response = await worker.default.fetch(request, env, ctx);
    expect(appFetch).toHaveBeenCalledWith(request, env, ctx);
    expect(await response.text()).toBe(request.url);
    expect(response.headers.get("cache-control")).toBeNull();
  });

  it.each(["/parent/token/__route.js?x=1", "/page.html__route.js"])(
    "prevents caching route metadata at %s",
    async path => {
      const request = new Request(new URL(path, "https://example.org"));
      const response = await worker.default.fetch(request, {}, {});
      expect(await response.text()).toBe(request.url);
      expect(response.headers.get("cache-control")).toBe("no-store");
    },
  );

  it("says our own origin for Twilio's form, which comes with none, and for nothing else, and hands on no cookie", async () => {
    appFetch.mockClear();
    const send = (path: string, headers: Record<string, string> = {}) =>
      worker.default.fetch(
        new Request("https://ruken.io" + path, {
          method: "POST",
          body: "Body=STOP",
          headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": "signed", ...headers },
        }),
        {},
        {},
      );
    await send("/webhooks/twilio", { cookie: "session=1" });
    await send("/webhooks/twilio", { origin: "https://evil.test" });
    await send("/webhooks/twilio/more");
    await send("/sign-out", { cookie: "session=1" });
    const [first, ...others] = appFetch.mock.calls.map(([request]) => request);
    expect([
      first!.headers.get("origin"),
      first!.headers.get("cookie"),
      first!.headers.get("x-twilio-signature"),
      await first!.text(),
    ]).toEqual(["https://ruken.io", null, "signed", "Body=STOP"]);
    expect(others.map(({ headers }) => headers.get("origin"))).toEqual(["https://evil.test", null, null]);
  });

  it("lets a mail app's own unsubscribe press through, which is a form with no origin, and none from another site", async () => {
    appFetch.mockClear();
    const send = (headers: Record<string, string>) =>
      worker.default.fetch(
        new Request("https://ruken.io/stop-emails?list=maker&who=1&ok=2", {
          method: "POST",
          body: "List-Unsubscribe=One-Click",
          headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
        }),
        {},
        {},
      );
    await send({ cookie: "session=1" });
    await send({ origin: "https://evil.test" });
    const said = appFetch.mock.calls.map(([{ headers }]) => [headers.get("origin"), headers.get("cookie")]);
    expect(said).toEqual([
      ["https://ruken.io", null],
      ["https://evil.test", null],
    ]);
  });

  it("does the books and then the account purge at 09:17 UTC, and the purge still runs when the books fail", async () => {
    appFetch.mockClear();
    const run = () => worker.default.scheduled({ cron: "17 9 * * *" }, { JOBS_SECRET: "example" }, {});
    const asked = ["http://ruken.internal/jobs/money", "http://ruken.internal/jobs/purge-accounts"].map(url => [
      url,
      "POST",
      "Bearer example",
    ]);
    const calls = () =>
      appFetch.mock.calls.map(([request]) => [request.url, request.method, request.headers.get("authorization")]);
    await run();
    expect(calls()).toEqual(asked);
    appFetch.mockClear();
    appFetch.mockImplementationOnce(() => new Response(null, { status: 500 }));
    await expect(run()).rejects.toThrow("/jobs/money answered 500");
    expect(calls()).toEqual(asked);
    appFetch.mockClear();
    appFetch.mockImplementationOnce(() => {
      throw new RangeError("words nobody should log");
    });
    await expect(run()).rejects.toThrow(/^\/jobs\/money stopped: RangeError$/);
    expect(calls()).toEqual(asked);
  });

  it.each(["0 * * * *"])(
    "asks for clip encoding, decision day, the receipt sweep and payouts, and then for what waits for an AI, on the %s cron",
    async cron => {
      appFetch.mockClear();
      await worker.default.scheduled({ cron }, { JOBS_SECRET: "example" }, {});
      expect(
        appFetch.mock.calls.map(([request]) => [request.url, request.method, request.headers.get("authorization")]),
      ).toEqual([
        ["http://ruken.internal/jobs/encode-clips", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/decision-day", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/sweep-commands", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/payouts", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/creators", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/texts", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/notices", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/github", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/help-chats", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/staff-ai", "POST", "Bearer example"],
        ["http://ruken.internal/jobs/look-posts", "POST", "Bearer example"],
      ]);
    },
  );

  it("cancels an unread job response even when it failed", async () => {
    let cancelled = false;
    appFetch.mockImplementationOnce(
      () =>
        new Response(
          new ReadableStream({
            cancel() {
              cancelled = true;
            },
          }),
          { status: 500 },
        ),
    );
    await expect(worker.default.scheduled({ cron: "0 * * * *" }, {}, {})).rejects.toThrow(
      "/jobs/encode-clips answered 500",
    );
    expect(cancelled).toBe(true);
  });

  it("fails a cron nobody set a line for, so a new trigger cannot quietly do nothing", async () => {
    expect(worker.default.scheduled({ cron: "5 5 * * *" } as never, {} as never, {} as never)).rejects.toThrow(
      "5 5 * * *",
    );
  });
});
