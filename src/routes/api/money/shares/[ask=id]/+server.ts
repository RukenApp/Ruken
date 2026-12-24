import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../../features/actions/actions.ts";
import { answerShares, isShareReply, shareAskFor, takeShareChange } from "../../../../../features/money/money.ts";

const noStore = { "cache-control": "private, no-store" };

/**
 * What someone in an ask presses. Someone whose account is closed or on hold is nobody here, so they can't answer. `404` is an ask
 * that isn't there for them: they were never in it, or it was taken back.
 */
export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const response = await answer();
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;

  async function answer() {
    if (!locals.viewer) return empty(401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { answer: reply, ...more } = fields;
    if (!isShareReply(reply) || Object.keys(more).length) return empty(400);
    const { userId } = locals.viewer;
    if (!await takeShareChange(userId)) return Response.json({ outcome: "many" });
    const outcome = await answerShares(params.ask, userId, reply);
    // A yes that waited for a take-back comes too late, and by then the ask isn't theirs to see.
    if (outcome === "missing" || outcome === "over" && !await shareAskFor(params.ask, userId)) return empty(404);
    return Response.json({ outcome });
  }
};
