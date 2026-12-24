import type { RequestHandler } from "./$types";
import { decideGameReports, noStore, report, staffLoad, staffPress } from "../../../../../features/staff/staff.ts";

export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "reports", access => report(access, event.locals.root)), { headers: noStore });

export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "reports", decideGameReports);
};
