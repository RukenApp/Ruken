import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { readRemoval, removeFromYourTurn } from "../../../../features/sends/sends.ts";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request }, viewer) => {
  return command(request, readRemoval, async (id, game) => (game === 404 ? 404 : removeFromYourTurn(viewer, id, game)));
});
