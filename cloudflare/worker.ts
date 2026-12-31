// What Cloudflare runs in production. The SvelteKit adapter builds the app's `fetch` and no scheduled jobs, so this
// wraps the built app, exports the encoder's class (every Durable Object class must be exported from the Worker), and
// handles V1's two crons. A cron knocks on its jobs' addresses inside this same Worker; the hourly jobs check clips, send out decisions, sweep receipts, send payday's payouts, text the notices people asked for, email makers their news, ask the staff AI about what waits and look at new posts. A cron with no line here throws, so a trigger added to
// wrangler.jsonc without one shows as a failed run instead of doing nothing.
import app from "../.svelte-kit/cloudflare/_worker.js";

import { ClipEncoder as Encoder, type EncoderEnv } from "./encoder/durable-object.ts";

/** Keep the built app and its jobs credential out of the encoder and the container. */
export class ClipEncoder extends Encoder {
  constructor(ctx: DurableObjectState, env: Env & EncoderEnv) {
    super(ctx, env, async (post, round) => {
      const response = await app.fetch(
        new Request("http://ruken.internal/jobs/look-clip", {
          method: "POST",
          headers: { authorization: `Bearer ${env.JOBS_SECRET ?? ""}`, "content-type": "application/json" },
          body: JSON.stringify({ post, round }),
        }),
        env,
        ctx,
      );
      void response.body?.cancel().catch(() => {});
      if (!response.ok) throw new Error("The fan clip job did not answer");
    });
  }
}

const JOBS: Readonly<Record<string, readonly string[]>> = {
  // 09:17 UTC every day: the books (slice 10), then the account purge (slice 3). With no payment provider the first does nothing.
  "17 9 * * *": ["/jobs/money", "/jobs/purge-accounts"],
  // Every hour on the hour: record and retry clips, send out due decisions, sweep old receipts, send the payouts two people
  // agreed to (slice 10), clean up creator posts, send the texts people asked for, email makers their news, send new files on GitHub for a check, look after the help chats and then run the two AI jobs. A slow look never holds up pay or cleanup.
  "0 * * * *": [
    "/jobs/encode-clips",
    "/jobs/decision-day",
    "/jobs/sweep-commands",
    "/jobs/payouts",
    "/jobs/creators",
    "/jobs/texts",
    "/jobs/notices",
    "/jobs/github",
    "/jobs/help-chats",
    "/jobs/staff-ai",
    "/jobs/look-posts",
  ],
};

interface Env {
  JOBS_SECRET?: string;
}

/** Called by machines, with a form and no origin. */
const UNSENT_ORIGIN = new Set(["/webhooks/twilio", "/stop-emails"]);

export default {
  async fetch(request: Request, env: Env, ctx: unknown): Promise<Response> {
    const { origin, pathname } = new URL(request.url);
    // Kit refuses a form without our own origin, and Twilio sends its calls as forms with none. So do mail apps when their reader
    // presses Unsubscribe. Those routes believe only a call that Twilio signed and an address that we signed, and read no cookie.
    if (UNSENT_ORIGIN.has(pathname) && !request.headers.has("origin")) {
      request = new Request(request);
      request.headers.set("origin", origin);
      request.headers.delete("cookie");
    }
    const response = await app.fetch(request, env, ctx);
    // Kit resolves routes before handle. These modules contain path params and build-specific imports.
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
        void answer.body?.cancel().catch(() => {});
        if (answer.status !== 200) failures.push(`${path} answered ${answer.status}`);
      } catch (error) {
        failures.push(`${path} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      }
    }
    if (failures.length > 0) throw new Error(failures.join("; "));
  },
};
