// What Cloudflare runs in production. The SvelteKit adapter builds the app's `fetch` and no scheduled jobs, so this
// wraps the built app, exports the encoder's class (every Durable Object class must be exported from the Worker), and
// handles V1's two crons. A cron knocks on its jobs' addresses inside this same Worker; the hourly jobs check clips, send out decisions, sweep receipts, send payday's payouts, ask the staff AI about what waits and look at new posts. A cron with no line here throws, so a trigger added to
// wrangler.jsonc without one shows as a failed run instead of doing nothing.
import app from "../.svelte-kit/cloudflare/_worker.js";

export { ClipEncoder } from "./encoder/durable-object.ts";

const JOBS: Readonly<Record<string, readonly string[]>> = {
  // 09:17 UTC every day: the books (slice 10), then the account purge (slice 3). With no payment provider the first does nothing.
  "17 9 * * *": ["/jobs/money", "/jobs/purge-accounts"],
  // Every hour on the hour: record and retry clips, send out due decisions, sweep old receipts, send the payouts two people
  // agreed to (slice 10), ask the staff AI about what waits, and look at the posts nobody looked at yet. With no payment provider
  // or AI service those last three do nothing. The payouts come before the two that wait for an AI, so a slow one never holds up pay.
  "0 * * * *": ["/jobs/encode-clips", "/jobs/decision-day", "/jobs/sweep-commands", "/jobs/payouts", "/jobs/staff-ai", "/jobs/look-posts"],
};

interface Env {
  JOBS_SECRET?: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: unknown): Promise<Response> {
    const response = await app.fetch(request, env, ctx);
    // Kit resolves routes before handle. These modules contain path params and build-specific imports.
    const { pathname } = new URL(request.url);
    if (pathname.endsWith("/__route.js") || pathname.endsWith(".html__route.js")) {
      response.headers.set("cache-control", "no-store");
    }
    return response;
  },
  async scheduled(controller: { cron: string }, env: Env, ctx: unknown): Promise<void> {
    const jobs = JOBS[controller.cron];
    if (jobs === undefined) throw new Error(`No job is set for the cron "${controller.cron}".`);
    const failures: string[] = [];
    for (const path of jobs) {
      // One that throws doesn't stop the next.
      try {
        const answer = await app.fetch(
          new Request(new URL(path, "http://ruken.internal"), {
            method: "POST",
            headers: { authorization: `Bearer ${env.JOBS_SECRET ?? ""}`, "content-type": "application/json" },
          }),
          env,
          ctx,
        );
        if (answer.status !== 200) failures.push(`${path} answered ${answer.status}`);
      } catch (error) {
        failures.push(`${path} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      }
    }
    if (failures.length > 0) throw new Error(failures.join("; "));
  },
};
