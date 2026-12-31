import type { RequestHandler } from "./$types";
import { pressLetter, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

/** A long answer, in the letters that take the most room. */
const MOST = 32_768;

export const PUT: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "letters", pressLetter, MOST);
});
