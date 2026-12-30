import type { RequestHandler } from "./$types";
import { answerLook, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

// The power is that of the thing asked about, so `answerLook` reads what it is and checks that.
export const PUT: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "every_job", answerLook);
});
