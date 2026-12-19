// What Cloudflare runs in production. The SvelteKit adapter builds the app's `fetch` and no scheduled jobs, so this
// wraps the built app, exports the encoder's class (every Durable Object class must be exported from the Worker), and
// handles V1's two crons. A cron knocks on its jobs' addresses inside this same Worker; the hourly jobs check clips, send out decisions and sweep receipts. A cron with no line here throws, so a trigger added to
// wrangler.jsonc without one shows as a failed run instead of doing nothing.
import app from "../.svelte-kit/cloudflare/_worker.js";

export { ClipEncoder } from "./encoder/durable-object.ts";

const JOBS: Readonly<Record<string, readonly string[]>> = {
  // 09:17 UTC every day: the account purge (slice 3).
  "17 9 * * *": ["/jobs/purge-accounts"],
  // Every hour on the hour: record and retry clips, send out due decisions and sweep old receipts.
  "0 * * * *": ["/jobs/encode-clips", "/jobs/decision-day", "/jobs/sweep-commands"],
};

interface Env {
  JOBS_SECRET?: string;
}

export default {
  fetch: app.fetch,
  async scheduled(controller: { cron: string }, env: Env, ctx: unknown): Promise<void> {
    const jobs = JOBS[controller.cron];
    if (jobs === undefined) throw new Error(`No job is set for the cron "${controller.cron}".`);
    const failures: string[] = [];
    for (const path of jobs) {
      const answer = await app.fetch(
        new Request(new URL(path, "http://ruken.internal"), {
          method: "POST",
          headers: { authorization: `Bearer ${env.JOBS_SECRET ?? ""}`, "content-type": "application/json" },
        }),
        env,
        ctx,
      );
      if (answer.status !== 200) failures.push(`${path} answered ${answer.status}`);
    }
    if (failures.length > 0) throw new Error(failures.join("; "));
  },
};
