import type { RequestHandler } from "./$types";
import { lookFor, staffPress } from "../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";

// A POST, so what was typed is in no address.
export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "look_up", lookFor);
});
