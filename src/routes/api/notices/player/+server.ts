import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import {
  followEmailsOpen,
  pickPlayerNotice,
  playerEmailsOpen,
  readPlayerPick,
} from "../../../../features/notices/notices.ts";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  if (!playerEmailsOpen(locals.root)) return new Response(null, { status: 404, headers: privately });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: privately });
  // These emails are for adults only.
  if (viewer.ageBand !== "adult") return new Response(null, { status: 403, headers: privately });
  const read = (fields: Record<string, unknown>) => {
    const pick = readPlayerPick(fields);
    return pick?.kind === "follow" && !followEmailsOpen(locals.root) ? null : pick;
  };
  const answer = await command(request, read, (id, pick) => pickPlayerNotice(viewer, id, pick));
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
