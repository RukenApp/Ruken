import type { RequestHandler } from "@sveltejs/kit";
import { fieldsOf } from "../../../../features/actions/actions.ts";
import { readPlayReport, reportsOpen, saidYesToEvents, takeReport } from "../../../../features/kit/kit.ts";

const noStore = { "cache-control": "private, no-store" };
/** Room for 20 stats and 20 events, each with the longest code there is. */
const MOST_BYTES = 3000;

/** What a game reports while someone plays. It needs no Idempotency-Key: an achievement and a best value are kept once, whatever is
 * sent twice. An event counts each time it comes, so a page doesn't send one again when it never heard the answer. */
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const fields = await fieldsOf(request, MOST_BYTES);
  if (fields instanceof Response) return fields;
  const report = readPlayReport(fields);
  if (!report) return new Response(null, { status: 400, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  // The same answer as to a code nobody listed, so a page shows no note and sends nothing again.
  if (!reportsOpen(locals.root)) return new Response(null, { status: 204, headers: noStore });
  const answer = await takeReport({ userId: locals.viewer.userId, events: saidYesToEvents(locals.consent) }, report);
  if (typeof answer === "number") return new Response(null, { status: answer, headers: noStore });
  if ("limited" in answer)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(answer.limited) } });
  return Response.json(answer, { headers: noStore });
};
