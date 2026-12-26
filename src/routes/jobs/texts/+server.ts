import type { RequestHandler } from "@sveltejs/kit";
import { empty } from "../../../features/actions/actions.ts";
import { sendNoticeTexts } from "../../../features/texts/texts.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  await sendNoticeTexts(locals.root);
  return empty(200);
};
