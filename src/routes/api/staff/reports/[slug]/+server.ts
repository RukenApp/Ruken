import type { RequestHandler } from "./$types";
import { decideGameReports, noStore, report, staffLoad, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "reports", access => report(access, event.locals.root)), { headers: noStore });

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "reports", decideGameReports);
});
