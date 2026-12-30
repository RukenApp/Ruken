import type { RequestHandler } from "./$types";
import { changeKept, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

// The press itself asks for the owner, as every press about money has a power of the money rooms at its address.
export const PUT: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "money_move", changeKept);
});
