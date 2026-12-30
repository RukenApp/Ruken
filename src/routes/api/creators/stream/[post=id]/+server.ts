import { json } from "@sveltejs/kit";
import { gate, isLive, postForAddress, watchLimit } from "../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";
import { emptyPrivately, notFromElsewherePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewherePrivately(async ({ locals, params, getClientAddress }) => {
  if (!gate(locals.root, "/api/creators/stream/[post=id]")) return emptyPrivately(404);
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
