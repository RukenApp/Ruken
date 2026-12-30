import type { RequestHandler } from "./$types";
import { match } from "../../../../params/id.ts";
import { empty, noStore, command, keyed } from "../../../../features/actions/actions.ts";
import { andLook } from "../../../../features/looks/looks.ts";
import { talkRepository, thread, readTopic, editTalk, deletePost } from "../../../../features/talks/talks.ts";

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!match(params.talk)) return empty(404);
  const data = await thread(locals.viewer, params.talk);
  return data ? Response.json(data, { headers: noStore }) : empty(404);
};

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.talk)) return empty(404);
  return command(request, readTopic, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      editTalk(talkRepository(undefined, undefined, locals.root.looker), viewer, id, params.talk, input),
    ),
  );
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.talk)) return empty(404);
  return keyed(request, id => deletePost(talkRepository(), viewer, id, { talkId: params.talk }));
};
