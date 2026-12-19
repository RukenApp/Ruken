import type { RequestHandler } from "@sveltejs/kit";
import { createChecks } from "../../../features/checks/checks.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404 });
  const says = await createChecks(locals.root).sendOutDecisionDays();
  return Response.json({ says: says.length ? says : pickMakerWords("en").checks.nothing });
};
