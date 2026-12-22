import type { RequestHandler } from "./$types";
import { lookFor, noStore, staffPress } from "../../../../features/staff/staff.ts";

// A POST, so what was typed is in no address.
export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "look_up", lookFor);
};
