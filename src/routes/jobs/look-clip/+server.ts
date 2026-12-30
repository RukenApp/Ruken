import type { RequestHandler } from "@sveltejs/kit";
import { empty, noStore } from "../../../features/actions/actions.ts";
import { clipIdOf, fanClipsToEncode, gate } from "../../../features/creators/creators.ts";
import { lookAtClip } from "../../../features/looks/looks.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

/** Only the encoder asks, for one upload. It cannot drain the rest of the queue. */
export const POST: RequestHandler = async ({ request, locals }) => {
  if (!gate(locals.root, "/jobs/look-clip")) return empty(404);
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  const input: unknown = await request.json().catch(() => null);
  if (
    !input ||
    typeof input !== "object" ||
    !("post" in input) ||
    !("round" in input) ||
    typeof input.post !== "string" ||
    !/^[a-z][a-z0-9]{23}$/.test(input.post) ||
    typeof input.round !== "number" ||
    !Number.isSafeInteger(input.round) ||
    input.round < 1 ||
    input.round > 999_999_999
  )
    return empty(400);
  await fanClipsToEncode(locals.root.files, undefined, { post: input.post, round: input.round });
  return Response.json(
    { taken: await lookAtClip(locals.root, clipIdOf(input.post, input.round)) },
    { headers: noStore },
  );
};
