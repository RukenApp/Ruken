import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { empty, actionRepository, command, readSwitch, followMaker } from "../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!validHandle(params.handle)) return empty(404);
  return command(request, readSwitch, (id, on) => followMaker(actionRepository(), viewer, id, params.handle, on));
});
