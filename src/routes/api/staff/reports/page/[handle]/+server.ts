import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../../features/accounts/accounts.ts";
import { decideReportedPage, noStore, staffPress } from "../../../../../../features/staff/staff.ts";

export const POST: RequestHandler = ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: noStore });
  return staffPress({ request, locals, params }, "reports", decideReportedPage);
};
