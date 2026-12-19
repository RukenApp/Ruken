import type { RequestHandler } from "@sveltejs/kit";
import { empty, noStore, sweepCommands } from "../../../features/actions/actions.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  return Response.json({ removed: await sweepCommands() }, { headers: noStore });
};
