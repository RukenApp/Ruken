import type { RequestHandler } from "./$types";
import { staffPress, whosePayment } from "../../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "money_see", whosePayment);
});
