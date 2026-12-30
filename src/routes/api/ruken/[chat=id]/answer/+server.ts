import { empty, noStore } from "../../../../../features/gethelp/gethelp.ts";
import { askHelper, helpChatOpen } from "../../../../../features/helpchat/helpchat.ts";
import { languageOfRequest } from "../../../../../features/shell/languages.ts";
import { switches } from "../../../../../features/staff/staff.ts";
import type { RequestHandler } from "./$types";

/**
 * Asks the helper about the chat's newest message. 202 while another ask is out. It needs no key and no limit of its own: a chat with
 * nothing to answer asks nothing, and messages are limited.
 */
export const POST: RequestHandler = async ({ request, url, locals, params, cookies }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!helpChatOpen(locals.root)) return empty(404);
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return empty(
    (await askHelper(
      locals.root,
      viewer,
      params.chat,
      [languageOfRequest(request, cookies)],
      (await switches()).ai_help,
    ))
      ? 200
      : 202,
  );
};
