import { json } from "@sveltejs/kit";
import { gate, isLive, postForAddress, watchLimit } from "../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

export const GET: RequestHandler = async ({ locals, params, getClientAddress, request, url }) => {
  if (!gate(locals.root, "/api/creators/stream/[post=id]")) return empty(404);
  // Same-origin GETs normally omit Origin.
  if (request.headers.has("origin")) {
    if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  }
  const { root, viewer } = locals;
  const limit = await watchLimit(viewer?.userId, getClientAddress, root.auth.secret, 1);
  if (!limit.allowed)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) } });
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
  return status ? json(status, { headers: noStore }) : empty(404);
};
