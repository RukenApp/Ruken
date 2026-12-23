import type { RequestHandler } from "./$types";
import { noStore, recordMore, saveRecord, staffLoad, staffPress } from "../../../../features/staff/staff.ts";

export const GET: RequestHandler = event => staffLoad(event, "every_job", access => recordMore(access, event));

export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "every_job", saveRecord);
};
