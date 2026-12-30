import type { RequestHandler } from "./$types";
import { command } from "../../../features/actions/actions.ts";
import { readSend, sendGame } from "../../../features/sends/sends.ts";
import { signedIn } from "../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals }, viewer) => {
  return command(request, readSend, async (id, input) =>
    input === 404 ? 404 : sendGame(viewer, id, input, () => locals.root.sendLimits()),
  );
});
