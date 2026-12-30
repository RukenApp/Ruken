import type { RequestHandler } from "./$types";
import { respond } from "../../../../features/actions/actions.ts";
import { markSeen } from "../../../../features/sends/sends.ts";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async (_event, viewer) => {
  return respond(await markSeen(viewer.userId));
});
