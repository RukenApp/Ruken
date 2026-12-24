import type { RequestHandler } from "@sveltejs/kit";
import { empty, noStore } from "../../../features/actions/actions.ts";
import { sendNext } from "../../../features/money/money.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  const hour = await sendNext(locals.root);
  // Cloudflare shows a run as failed when a job doesn't answer 200.
  return Response.json(hour, { status: hour.failed?.length ? 500 : 200, headers: noStore });
};
