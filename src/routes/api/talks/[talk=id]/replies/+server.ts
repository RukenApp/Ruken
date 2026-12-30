import type { RequestHandler } from "./$types";
import { match } from "../../../../../params/id.ts";
import { empty, noStore, command } from "../../../../../features/actions/actions.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import {
  talkRepository,
  offsetOf,
  readUnder,
  repliesOf,
  readReply,
  reply,
} from "../../../../../features/talks/talks.ts";

export const GET: RequestHandler = async ({ url, locals, params }) => {
  if (!match(params.talk)) return empty(404);
  const under = readUnder(url.searchParams),
    offset = offsetOf(url.searchParams);
  if (under === false || offset === null) return empty(400);
  const data = await repliesOf(locals.viewer, params.talk, offset, under);
  return data ? Response.json(data, { headers: noStore }) : empty(404);
};

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.talk)) return empty(404);
  return command(request, readReply, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      reply(talkRepository(undefined, undefined, locals.root.looker), viewer, id, params.talk, input),
    ),
  );
};
