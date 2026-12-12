// What Cloudflare runs (cloudflare/worker.ts): the built app's fetch, the encoder's class, and the cron handler for
// V1's two schedules, which knocks on no job until the accounts and review slices bring theirs.
import { describe, expect, it, mock } from "bun:test";

const appFetch = mock(() => new Response("app"));
mock.module("../../.svelte-kit/cloudflare/_worker.js", () => ({ default: { fetch: appFetch } }));
mock.module("cloudflare:workers", () => ({ DurableObject: class {} }));

// Named through a variable so the type check does not follow it into the adapter's build (cloudflare/ is checked by
// these tests, not by the type check, as V1's worker was).
const WORKER = "../../cloudflare/worker.ts";
const worker = (await import(WORKER)) as {
  ClipEncoder: unknown;
  default: { fetch: unknown; scheduled(controller: { cron: string }, env: unknown, ctx: unknown): Promise<void> };
};

describe("cloudflare/worker.ts", () => {
  it("exports the ClipEncoder class the live Worker's namespace needs", () => {
    expect(typeof worker.ClipEncoder).toBe("function");
  });

  it("answers requests with the built app", () => {
    expect(worker.default.fetch).toBe(appFetch as never);
  });

  it.each(["17 9 * * *", "0 * * * *"])("runs the %s cron without knocking on any job yet", async (cron) => {
    appFetch.mockClear();
    await worker.default.scheduled({ cron } as never, {} as never, {} as never);
    expect(appFetch).not.toHaveBeenCalled();
  });

  it("fails a cron nobody set a line for, so a new trigger cannot quietly do nothing", async () => {
    expect(worker.default.scheduled({ cron: "5 5 * * *" } as never, {} as never, {} as never)).rejects.toThrow("5 5 * * *");
  });
});
