import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../../features/actions/actions.ts";
import {
  answerShares,
  isSeen,
  isShareAsk,
  isShareReply,
  shareAskFor,
  sharesOpen,
  takeShareChange,
} from "../../../../../features/money/money.ts";

const noStore = { "cache-control": "private, no-store" };

/**
 * What someone in an ask presses, and the ask as it is after that. Someone whose account is closed or on hold is nobody here, so they
 * can't answer, and `403` tells who is on hold. While shares are shut, one that is there can still be answered. `404` is an ask that isn't there for them: they were never in it, or it was taken back.
 */
export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const response = await answer();
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;

  async function answer() {
    if (!locals.viewer) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { answer: reply, seen, ...more } = fields;
    if (!isShareReply(reply) || Object.keys(more).length) return empty(400);
    // Whoever asks again says what they saw, so an answer they never saw isn't wiped.
    if (reply === "again" ? !isSeen(seen) : seen !== undefined) return empty(400);
    const { userId } = locals.viewer;
    // Where nobody can ask, a press for no ask writes nothing.
    if (!sharesOpen(locals.root) && !(await isShareAsk(params.ask))) return empty(404);
    if (!(await takeShareChange(userId)).allowed) return Response.json({ outcome: "many" });
    const outcome = await answerShares(params.ask, userId, reply, undefined, isSeen(seen) ? seen : undefined);
    // An answer that waited for a take-back comes too late, and one can be taken back right after it. By then the ask isn't theirs to see.
    const ask = outcome === "missing" ? null : await shareAskFor(params.ask, userId);
    return ask ? Response.json({ outcome, ask }) : empty(404);
  }
};
