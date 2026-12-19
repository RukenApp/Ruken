import type { RequestHandler } from "@sveltejs/kit";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";
import { encodeClips } from "../../../features/games/games.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404 });
  return Response.json({ requested: await encodeClips(locals.root) });
};
