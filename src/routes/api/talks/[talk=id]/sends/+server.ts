import type { RequestHandler } from "./$types";
import { command } from "../../../../../features/actions/actions.ts";
import { empty, noStore } from "../../../../../features/inbox/inbox.ts";
import { readTalkSend, sendTalk } from "../../../../../features/sends/sends.ts";
import { thread } from "../../../../../features/talks/talks.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  const response = await command(request, readTalkSend, async (id, { to }) => {
    const talk = await thread(viewer, params.talk);
    if (!talk || talk.hidden) return 404;
    return sendTalk(viewer, id, params.talk, to, () => locals.root.sendLimits());
  });
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
};
