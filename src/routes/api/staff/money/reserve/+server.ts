import type { RequestHandler } from "./$types";
import { changeKept, noStore, staffPress } from "../../../../../features/staff/staff.ts";

// The press itself asks for the owner, as every press about money has a power of the money rooms at its address.
export const PUT: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "money_move", changeKept);
};
