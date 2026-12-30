import type { RequestHandler } from "./$types";
import { staffPress, tryAgain } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "owner", tryAgain);
});
