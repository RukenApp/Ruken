import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../../features/actions/actions.ts";
import { gate } from "../../../../../features/creators/creators.ts";
import { askCreator, takeCreatorQuestion } from "../../../../../features/money/store/creator-questions.ts";
import { addDays, questionIn, startOf } from "../../../../../features/money/money.ts";
import { chicagoDayOf, systemClock } from "../../../../../lib/clock.ts";
import { match } from "../../../../../params/id.ts";
import { fromHerePrivately, privately } from "../../../../../lib/server/from-here.ts";

const many = (seconds: number) =>
  new Response(null, { status: 429, headers: { ...privately, "retry-after": String(seconds) } });

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  if (!gate(locals.root, "/api/money/creators/questions"))
    return new Response(null, { status: 404, headers: privately });
  const response = await answer();
  response.headers.set("cache-control", privately["cache-control"]);
  return response;

  async function answer() {
    if (!locals.viewer) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { statement, line, says: typed, ...more } = fields,
      says = questionIn(typed);
    if (typeof statement !== "string" || typeof line !== "string" || !says || Object.keys(more).length)
      return empty(400);
    if (!match(statement)) return empty(404);
    const { userId } = locals.viewer,
      limit = await takeCreatorQuestion(userId);
    if (!limit.allowed) return many(limit.retryAfterSeconds);
    const outcome = await askCreator(userId, statement, line, says);
    if (outcome === "many") {
      const now = systemClock.epochMs();
      return many(Math.ceil((+startOf(addDays(chicagoDayOf(now), 1)) - now) / 1000));
    }
    return outcome ? Response.json({ outcome }) : empty(404);
  }
});
