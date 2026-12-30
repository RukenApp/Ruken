import { empty, helpCommand, noStore, readReport } from "../../../../../../features/gethelp/gethelp.ts";
import { helpChatOpen, reportAnswer } from "../../../../../../features/helpchat/helpchat.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!helpChatOpen(locals.root)) return empty(404);
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(request, readReport, (id, { reason, note }) =>
    reportAnswer(viewer, id, params.message, reason, note),
  );
};
