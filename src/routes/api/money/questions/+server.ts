import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../features/actions/actions.ts";
import { askAboutLine, moneyOn, questionIn } from "../../../../features/money/money.ts";
import { match } from "../../../../params/id.ts";

const noStore = { "cache-control": "private, no-store" };

/** Asks a person at Ruken about one line of a statement that they may read. For anyone else there is no such statement. */
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const response = await answer();
  response.headers.set("cache-control", noStore["cache-control"]);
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
};
