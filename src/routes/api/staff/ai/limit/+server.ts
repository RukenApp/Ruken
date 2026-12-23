import type { RequestHandler } from "./$types";
import { askForLimit, noStore, setLimit, staffPress } from "../../../../../features/staff/staff.ts";

export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "set_up", askForLimit);
};

export const PUT: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "owner", setLimit);
};
