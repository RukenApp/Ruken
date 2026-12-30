import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { pickPlayerNotice, playerEmailsOpen, readPlayerPick } from "../../../../features/notices/notices.ts";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  if (!playerEmailsOpen(locals.root)) return new Response(null, { status: 404, headers: privately });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: privately });
  // These emails are for adults only.
  if (viewer.ageBand !== "adult") return new Response(null, { status: 403, headers: privately });
  const answer = await command(request, readPlayerPick, (id, pick) => pickPlayerNotice(viewer, id, pick));
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
