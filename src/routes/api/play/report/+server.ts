import type { RequestHandler } from "@sveltejs/kit";
import { fieldsOf } from "../../../../features/actions/actions.ts";
import { readPlayReport, reportsOpen, saidYesToEvents, takeReport } from "../../../../features/kit/kit.ts";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

/** Room for 20 stats and 20 events, each with the longest code there is. */
const MOST_BYTES = 3000;

/** What a game reports while someone plays. It needs no Idempotency-Key: an achievement and a best value are kept once, whatever is
 * sent twice. An event counts each time it comes, so a page doesn't send one again when it never heard the answer. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  const fields = await fieldsOf(request, MOST_BYTES);
  if (fields instanceof Response) return fields;
  const report = readPlayReport(fields);
  if (!report) return new Response(null, { status: 400, headers: privately });
  if (!locals.viewer) return new Response(null, { status: 401, headers: privately });
  // The same answer as to a code nobody listed, so a page shows no note and sends nothing again.
  if (!reportsOpen(locals.root)) return new Response(null, { status: 204, headers: privately });
  const answer = await takeReport({ userId: locals.viewer.userId, events: saidYesToEvents(locals.consent) }, report);
  if (typeof answer === "number") return new Response(null, { status: answer, headers: privately });
  if ("limited" in answer)
    return new Response(null, { status: 429, headers: { ...privately, "retry-after": String(answer.limited) } });
  return Response.json(answer, { headers: privately });
});
