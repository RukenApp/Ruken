import type { RequestHandler } from "./$types";
import { answerMoneyQuestion, staffPress } from "../../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "money_move", answerMoneyQuestion);
});
