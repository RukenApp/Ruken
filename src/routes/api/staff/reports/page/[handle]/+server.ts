import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../../features/accounts/accounts.ts";
import { decideReportedPage, noStore, staffPress } from "../../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(({ request, params, locals }) => {
  if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: noStore });
  return staffPress({ request, locals, params }, "reports", decideReportedPage);
});
