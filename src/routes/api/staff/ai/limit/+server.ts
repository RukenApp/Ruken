import type { RequestHandler } from "./$types";
import { askForLimit, setLimit, staffPress } from "../../../../../features/staff/staff.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "set_up", askForLimit);
});

export const PUT: RequestHandler = fromHerePrivately(({ request, locals, params }) => {
  return staffPress({ request, locals, params }, "owner", setLimit);
});
