import { empty, helpCommand, noStore } from "../../../../../features/gethelp/gethelp.ts";
import { helpChatOpen, press } from "../../../../../features/helpchat/helpchat.ts";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!helpChatOpen(locals.root)) return empty(404);
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(
    request,
    fields => {
      const { state } = fields;
      return Object.keys(fields).length === 1 && (state === "fixed" || state === "person") ? state : null;
    },
    (id, state) => press(viewer, id, params.chat, state),
  );
};
