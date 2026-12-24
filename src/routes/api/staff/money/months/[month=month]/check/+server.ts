import type { RequestHandler } from "./$types";
import { checkTheMonth, noStore, staffPress } from "../../../../../../../features/staff/staff.ts";

export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "money_move", checkTheMonth);
};
