import type { RequestHandler } from "@sveltejs/kit";
import { sweepCreators } from "../../../features/creators/creators.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  const headers = { "cache-control": "private, no-store" };
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404, headers });
  await sweepCreators(locals.root);
  return new Response(null, { headers });
};
