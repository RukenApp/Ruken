import type { RequestHandler } from "./$types";
import { helpCommand, readReport, report } from "../../../../../../features/gethelp/gethelp.ts";
import { signedInPrivately } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, params }, viewer) => {
  return helpCommand(request, readReport, (id, input) => report(viewer, id, params.message, input.reason, input.note));
});
