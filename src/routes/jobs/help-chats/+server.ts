import type { RequestHandler } from "@sveltejs/kit";
import { empty } from "../../../features/actions/actions.ts";
import { sweepChats } from "../../../features/helpchat/helpchat.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

/** Behind no gate, so chats from before one was shut still go when they are old. */
export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  await sweepChats();
  return empty(200);
};
