import type { RequestHandler } from "./$types";
import {
  DECIDE_GAME_BYTES,
  decideGame,
  noStore,
  review,
  staffLoad,
  staffPress,
} from "../../../../../features/staff/staff.ts";

export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "to_check", access => review(access, event.locals.root)), { headers: noStore });

export const POST: RequestHandler = ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return staffPress({ request, locals, params }, "to_check", decideGame, DECIDE_GAME_BYTES);
};
