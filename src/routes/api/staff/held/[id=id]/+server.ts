import type { RequestHandler } from "./$types";
import { decideHeld, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "reports", decideHeld);
});
