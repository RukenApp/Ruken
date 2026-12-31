// What a run of the timed jobs tells Sentry (cloudflare/worker.ts sends it when the run is over): that it ran, so Sentry
// emails the owner when an hour passes without one, and each job that failed.
import { captureCheckIn } from "@sentry/sveltekit";
import { alarm } from "../../lib/server/alarm.ts";

/** The hourly run. Sentry's free plan watches one schedule, and this is the one everything else hangs on. */
export const HOURLY = "0 * * * *";
const JOB = /^\/jobs\/[a-z-]+ (?:answered \d{3}|stopped: \w+|is still going|never began)$/;

export interface JobRun {
  cron: string;
  failures: string[];
}

/** The run in a request's body, or null when it isn't one. Only the lines the Worker writes count. */
export function readJobRun(body: unknown): JobRun | null {
  if (typeof body !== "object" || body === null) return null;
  const { cron, failures } = body as Partial<Record<keyof JobRun, unknown>>;
  if (typeof cron !== "string" || !Array.isArray(failures) || failures.length > 50) return null;
  const lines = failures.filter((line): line is string => typeof line === "string" && JOB.test(line));
  return lines.length === failures.length ? { cron, failures: lines } : null;
}

export function reportJobs({ cron, failures }: JobRun) {
  for (const failure of failures) alarm(`A timed job failed: ${failure}`);
  if (cron === HOURLY)
    captureCheckIn(
      { monitorSlug: "hourly-jobs", status: "ok" },
      // Sentry makes the watch from this the first time. One missed hour can be Cloudflare's own; two in a row is an email.
      {
        schedule: { type: "crontab", value: HOURLY },
        checkinMargin: 20,
        timezone: "UTC",
        failureIssueThreshold: 2,
        recoveryThreshold: 1,
      },
    );
}
