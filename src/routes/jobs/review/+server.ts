import type { RequestHandler } from "@sveltejs/kit";
import { createChecks, readReviewOrder } from "../../../features/checks/checks.ts";
import { GameError } from "../../../features/games/games.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

function answer(body: object, status = 200) {
  return new Response(JSON.stringify(body, null, 2), { status, headers: { "content-type": "application/json" } });
}

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404 });
  const order = readReviewOrder(await request.json().catch(() => null));
  if ("problem" in order) return answer(order, 400);
  try {
    return answer(await createChecks(locals.root).review(order));
  } catch (error) {
    if (error instanceof GameError) return answer({ problem: error.message }, error.status);
    throw error;
  }
};
