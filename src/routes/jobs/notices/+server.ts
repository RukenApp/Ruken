import type { RequestHandler } from "@sveltejs/kit";
import { empty } from "../../../features/actions/actions.ts";
import { letterHour } from "../../../features/letters/letters.ts";
import { sendNews, sendPlayerNews } from "../../../features/notices/notices.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  // First, as the law counts the hours of some of them.
  await letterHour(locals.root);
  await sendNews(locals.root);
  await sendPlayerNews(locals.root);
  return empty(200);
};
