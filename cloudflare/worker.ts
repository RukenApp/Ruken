// What Cloudflare runs in production. The SvelteKit adapter builds the app's `fetch` and no scheduled jobs, so this
// wraps the built app, exports the encoder's class (every Durable Object class must be exported from the Worker), and
// handles V1's two crons. A cron knocks on its jobs' addresses inside this same Worker; JOBS says which. A cron with no line here throws, so a trigger added to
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
  // Every hour on the hour. What keeps people safe goes first, so nothing before it can use up the run: look at new posts, and
  // ask the staff AI about what waits. The payouts two people agreed to (slice 10) may take 8 minutes, so they begin next. Then
  // record and retry clips, send out due decisions, sweep old receipts, clean up creator posts, send the texts people asked for, email makers their news, send new
  // files on GitHub for a check and look after the help chats.
  "0 * * * *": [
    "/jobs/look-posts",
    "/jobs/staff-ai",
    "/jobs/payouts",
    "/jobs/encode-clips",
    "/jobs/decision-day",
    "/jobs/sweep-commands",
    "/jobs/creators",
    "/jobs/texts",
    "/jobs/notices",
    "/jobs/github",
    "/jobs/help-chats",
  ],
};

/** Cloudflare ends a run after 15 minutes without a word, so ours is over before that, with time to say what became of it. */
const RUN_MS = 14 * 60_000;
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
    /** Knocks on one address inside this Worker. */
    const knock = async (path: string, body?: unknown) => {
      const answer = await app.fetch(
        new Request(new URL(path, "http://ruken.internal"), {
          method: "POST",
          headers: { authorization: `Bearer ${env.JOBS_SECRET ?? ""}`, "content-type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
        env,
        ctx,
      );
      void answer.body?.cancel().catch(() => {});
      return answer.status === 200 ? null : `answered ${answer.status}`;
    };
    /** What came of it, or that it is still going when the time is over. It never throws. */
    const within = async (ms: number, asked: Promise<string | null>) => {
      let limit: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<string>(done => {
        limit = setTimeout(() => {
          done("is still going");
        }, ms);
      });
      const done = asked.catch((error: unknown) => `stopped: ${error instanceof Error ? error.name : "unknown"}`);
      return Promise.race([done, late]).finally(() => {
        clearTimeout(limit);
      });
    };

    const end = Date.now() + RUN_MS;
    const said: Promise<string | null>[] = [];
    // One that throws, or never answers, doesn't stop the next. Each is waited for as long as its share of the time that is left, so
    // the last one always begins too. A slow one isn't stopped: it goes on beside the others, and what came of it is told at the end.
    for (const [nth, path] of jobs.entries()) {
      const asked = knock(path);
      said.push(within(end - Date.now(), asked));
      await within((end - Date.now()) / (jobs.length - nth), asked);
    }
    const failures = (await Promise.all(said)).flatMap((wrong, nth) => (wrong ? [`${jobs[nth]!} ${wrong}`] : []));
    // Sentry emails the owner about each failure, and when this doesn't come at all (src/features/shell/job-report.ts).
    const unsaid = await within(30_000, knock("/jobs/report", { cron: controller.cron, failures }));
    if (unsaid) failures.push(`/jobs/report ${unsaid}`);
    if (failures.length > 0) throw new Error(failures.join("; "));
  },
};
