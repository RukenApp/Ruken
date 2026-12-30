import type { RequestHandler } from "./$types";
import { command } from "../../../../../features/actions/actions.ts";
import { noStore } from "../../../../../features/inbox/inbox.ts";
import { readTalkSend, sendTalk } from "../../../../../features/sends/sends.ts";
import { thread } from "../../../../../features/talks/talks.ts";
import { signedInPrivately } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, locals, params }, viewer) => {
  const response = await command(request, readTalkSend, async (id, { to }) => {
    const talk = await thread(viewer, params.talk);
    if (!talk || talk.hidden) return 404;
    return sendTalk(viewer, id, params.talk, to, () => locals.root.sendLimits());
  });
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
});
