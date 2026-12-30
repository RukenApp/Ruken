import { empty, helpCommand, readReport } from "../../../../../../features/gethelp/gethelp.ts";
import { helpChatOpen, reportAnswer } from "../../../../../../features/helpchat/helpchat.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
  if (!helpChatOpen(locals.root)) return empty(404);
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(request, readReport, (id, { reason, note }) =>
    reportAnswer(viewer, id, params.message, reason, note),
  );
});
