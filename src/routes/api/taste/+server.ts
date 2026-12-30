import type { RequestHandler } from "./$types";
import { actionRepository, command, readTaste, taste } from "../../../features/actions/actions.ts";
import { signedIn } from "../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request }, viewer) => {
  return command(request, readTaste, (id, input) => taste(actionRepository(), viewer, id, input));
});
