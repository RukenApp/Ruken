import type { RequestHandler } from "./$types";
import {
  DECIDE_GAME_BYTES,
  decideGame,
  noStore,
  review,
  staffLoad,
  staffPress,
} from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = async event =>
  Response.json(await staffLoad(event, "to_check", access => review(access, event.locals.root)), { headers: noStore });

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "to_check", decideGame, DECIDE_GAME_BYTES);
});
