import type { RequestHandler } from "@sveltejs/kit";
import { readJobRun, reportJobs } from "../../../features/shell/job-report.ts";
import { empty } from "../../../lib/server/from-here.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

/** Asks the database nothing, so it also tells of a run that failed because the database is down. */
export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  const run = readJobRun(await request.json().catch(() => null));
  if (!run) return empty(400);
  reportJobs(run);
  return empty(200);
};
