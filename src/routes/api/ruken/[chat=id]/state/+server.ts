import { empty, helpCommand } from "../../../../../features/gethelp/gethelp.ts";
import { helpChatOpen, press } from "../../../../../features/helpchat/helpchat.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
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
});
