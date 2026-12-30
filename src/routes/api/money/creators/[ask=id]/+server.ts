import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../../features/actions/actions.ts";
import { gate } from "../../../../../features/creators/creators.ts";
import { isPoolReply } from "../../../../../features/money/creator-pool.ts";
import { takeShareChange } from "../../../../../features/money/money.ts";
import { answerPool } from "../../../../../features/money/store/creator-pool.ts";
import { fromHerePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
  if (!gate(locals.root, "/api/money/creators/[ask=id]"))
    return new Response(null, { status: 404, headers: privately });
  const response = await answer();
  response.headers.set("cache-control", privately["cache-control"]);
  return response;

  async function answer() {
    if (!locals.viewer) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { answer: reply, ...more } = fields;
    if (!isPoolReply(reply) || Object.keys(more).length) return empty(400);
    const { userId } = locals.viewer;
    const limit = await takeShareChange(userId);
    if (!limit.allowed)
      return new Response(null, {
        status: 429,
        headers: { "cache-control": "private, no-store", "retry-after": String(limit.retryAfterSeconds) },
      });
    const outcome = await answerPool(params.ask, userId, reply);
    return outcome === "missing" ? empty(404) : Response.json({ outcome });
  }
});
