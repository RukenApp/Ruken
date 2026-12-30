import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../features/actions/actions.ts";
import { gate } from "../../../../features/creators/creators.ts";
import { isPoolDeal } from "../../../../features/money/creator-pool.ts";
import { takeShareChange } from "../../../../features/money/money.ts";
import { askPool } from "../../../../features/money/store/creator-pool.ts";

const noStore = { "cache-control": "private, no-store" };

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/money/creators")) return new Response(null, { status: 404, headers: noStore });
  const response = await answer();
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;

  async function answer() {
    if (!locals.viewer) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { percent, clips, ...more } = fields,
      deal = { percent, clips };
    if (!isPoolDeal(deal) || Object.keys(more).length) return empty(400);
    const { userId } = locals.viewer;
    const limit = await takeShareChange(userId);
    if (!limit.allowed)
      return new Response(null, {
        status: 429,
        headers: { "cache-control": "private, no-store", "retry-after": String(limit.retryAfterSeconds) },
      });
    const said = await askPool(userId, deal);
    if ("asked" in said) return Response.json({ outcome: said.agreed ? "agreed" : "asked", id: said.asked });
    const { problem, ...about } = said;
    return problem === "missing" ? empty(404) : Response.json({ outcome: problem, ...about });
  }
};
