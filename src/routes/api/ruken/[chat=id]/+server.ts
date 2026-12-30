import { empty, helpCommand } from "../../../../features/gethelp/gethelp.ts";
import { helpChatOpen, readSaid, tellRuken } from "../../../../features/helpchat/helpchat.ts";
import { switches } from "../../../../features/staff/staff.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";

/** More words in a chat. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
  if (!helpChatOpen(locals.root)) return empty(404);
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(request, readSaid, async (id, words) =>
    tellRuken(locals.root, viewer, id, words, params.chat, (await switches()).ai_help),
  );
});
