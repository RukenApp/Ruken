// What Cloudflare runs (cloudflare/worker.ts): the built app's fetch, the encoder's class, and the cron handler for
// V1's two schedules, with the daily account purge.
import { describe, expect, it, jest, mock } from "bun:test";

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
    const asked = ["money", "purge-accounts", "report"].map(job => [
      "http://ruken.internal/jobs/" + job,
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

  const HOURLY = { cron: "0 * * * *" };
  const HOUR = [
    "look-posts",
    "staff-ai",
    "payouts",
    "encode-clips",
    "decision-day",
    "sweep-commands",
    "creators",
    "texts",
    "notices",
    "github",
    "help-chats",
  ];
  const asked = () => appFetch.mock.calls.map(([request]) => request.url.replace("http://ruken.internal/jobs/", ""));
  const reported = async () => appFetch.mock.calls.at(-1)![0].json() as Promise<unknown>;

  it("looks at what could harm someone first every hour, then does the rest, and reports that it ran", async () => {
    appFetch.mockClear();
    await worker.default.scheduled(HOURLY, { JOBS_SECRET: "example" }, {});
    expect(asked()).toEqual([...HOUR, "report"]);
    for (const [request] of appFetch.mock.calls)
      expect([request.method, request.headers.get("authorization")]).toEqual(["POST", "Bearer example"]);
    expect(await reported()).toEqual({ cron: HOURLY.cron, failures: [] });
  });

  it("reports the jobs that failed, and fails when even that can't be said", async () => {
    appFetch.mockClear();
    appFetch.mockImplementationOnce(() => new Response(null, { status: 500 }));
    await expect(worker.default.scheduled(HOURLY, {}, {})).rejects.toThrow(/^\/jobs\/look-posts answered 500$/);
    expect(await reported()).toEqual({ cron: HOURLY.cron, failures: ["/jobs/look-posts answered 500"] });
    const usual = appFetch.getMockImplementation()!;
    appFetch.mockImplementation(request =>
      request.url.endsWith("/report") ? new Response(null, { status: 404 }) : usual(request),
    );
    await expect(worker.default.scheduled(HOURLY, {}, {})).rejects.toThrow("/jobs/report answered 404");
    appFetch.mockImplementation(usual);
  });

  it("goes on past jobs that never answer, and has reported before Cloudflare ends the run", async () => {
    appFetch.mockClear();
    const usual = appFetch.getMockImplementation()!;
    appFetch.mockImplementation(
      request => (request.url.endsWith("/report") ? usual(request) : new Promise(() => {})) as Response,
    );
    jest.useFakeTimers({ now: 0 });
    try {
      let said = "";
      const run = worker.default.scheduled(HOURLY, {}, {}).catch((error: Error) => (said = error.message));
      for (let minute = 0; minute < 15 && !said; minute++) {
        jest.advanceTimersByTime(60_000);
        for (let turn = 0; turn < 20; turn++) await Promise.resolve();
      }
      await run;
      expect(Date.now()).toBeLessThanOrEqual(14 * 60_000);
      const { failures } = (await reported()) as { failures: string[] };
      expect(failures).toHaveLength(HOUR.length);
      expect(failures[0]).toBe("/jobs/look-posts is still going");
      expect(asked()).toEqual([...HOUR, "report"]);
      expect(failures.at(-1)).toBe("/jobs/help-chats is still going");
      expect(said).toBe(failures.join("; "));
    } finally {
      jest.useRealTimers();
      appFetch.mockImplementation(usual);
    }
  });

  it("lets a slow job finish beside the others, and then has nothing to report", async () => {
    appFetch.mockClear();
    const usual = appFetch.getMockImplementation()!;
    appFetch.mockImplementation(request =>
      request.url.endsWith("/payouts")
        ? (new Promise(done => setTimeout(() => done(new Response("ok")), 9 * 60_000)) as unknown as Response)
        : usual(request),
    );
    jest.useFakeTimers({ now: 0 });
    try {
      let over = false;
      const run = worker.default.scheduled(HOURLY, {}, {}).finally(() => (over = true));
      for (let minute = 0; minute < 15 && !over; minute++) {
        for (let turn = 0; turn < 200; turn++) await Promise.resolve();
        if (minute === 8) expect(asked()).toEqual(HOUR);
        jest.advanceTimersByTime(60_000);
        for (let turn = 0; turn < 200; turn++) await Promise.resolve();
      }
      await run;
      expect(Date.now()).toBe(9 * 60_000);
      expect(await reported()).toEqual({ cron: HOURLY.cron, failures: [] });
    } finally {
      jest.useRealTimers();
      appFetch.mockImplementation(usual);
    }
  });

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
      "/jobs/look-posts answered 500",
    );
    expect(cancelled).toBe(true);
  });

  it("fails a cron nobody set a line for, so a new trigger cannot quietly do nothing", async () => {
    expect(worker.default.scheduled({ cron: "5 5 * * *" } as never, {} as never, {} as never)).rejects.toThrow(
      "5 5 * * *",
    );
  });
});
