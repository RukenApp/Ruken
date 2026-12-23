import type { RequestHandler } from "./$types";
import { addToStaff, noStore, staffPress } from "../../../../features/staff/staff.ts";

export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "staff_room", addToStaff);
};
