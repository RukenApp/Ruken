import type { RequestHandler } from "./$types";
import { answerLook, noStore, staffPress } from "../../../../../features/staff/staff.ts";

// The power is that of the thing asked about, so `answerLook` reads what it is and checks that.
export const PUT: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "every_job", answerLook);
};
