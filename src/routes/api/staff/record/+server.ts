import type { RequestHandler } from "./$types";
import { recordMore, saveRecord, staffLoad, staffPress } from "../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";

export const GET: RequestHandler = event => staffLoad(event, "every_job", access => recordMore(access, event));

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "every_job", saveRecord);
});
