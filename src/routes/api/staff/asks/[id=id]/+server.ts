import type { RequestHandler } from "./$types";
import { answerAsk, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

// The power is the ask's own, so `answerAsk` reads which kind it is and checks that.
export const PUT: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "every_job", answerAsk);
});
