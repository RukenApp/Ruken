import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../features/actions/actions.ts";
import { askAboutLine, moneyOn, questionIn } from "../../../../features/money/money.ts";
import { match } from "../../../../params/id.ts";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

/** Asks a person at Ruken about one line of a statement that they may read. For anyone else there is no such statement. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  const response = await answer();
  response.headers.set("cache-control", privately["cache-control"]);
  return response;

  async function answer() {
    if (!moneyOn(locals.root)) return empty(404);
    if (!locals.viewer) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { statement, line, says: typed, ...more } = fields,
      says = questionIn(typed);
    if (typeof statement !== "string" || typeof line !== "string" || !says || Object.keys(more).length)
      return empty(400);
    const outcome = match(statement) ? await askAboutLine(locals.viewer.userId, { statement, line, says }) : null;
    return outcome ? Response.json({ outcome }) : empty(404);
  }
});
