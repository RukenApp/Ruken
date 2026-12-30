import { json } from "@sveltejs/kit";
import { gate, isLive, postForAddress, watchLimit } from "../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../features/people/people.ts";
import type { RequestEvent, RequestHandler } from "./$types";
import { emptyPrivately, notFromElsewherePrivately, privately } from "../../../../../lib/server/from-here.ts";

const whetherLive = notFromElsewherePrivately(async ({ locals, params, getClientAddress }: RequestEvent) => {
  const { root, viewer } = locals;
  const limit = await watchLimit(viewer?.userId, getClientAddress, root.auth.secret, 1);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  const card = await postForAddress(
    root,
    viewer && {
      userId: viewer.userId,
      ageBand: viewer.ageBand,
      apart: await apartOf(viewer.userId),
    },
    params.post,
  );
  const status = card && isLive(card);
  return status ? json(status, { headers: privately }) : emptyPrivately(404);
});

/** The gate answers first, so while it is shut every request gets the same 404. */
export const GET: RequestHandler = event => {
  if (!gate(event.locals.root, "/api/creators/stream/[post=id]")) return emptyPrivately(404);
  return whetherLive(event);
};
