import type { RequestHandler } from "./$types";
import { match } from "../../../../params/id.ts";
import { empty, noStore, command, keyed } from "../../../../features/actions/actions.ts";
import { andLook } from "../../../../features/looks/looks.ts";
import { talkRepository, thread, readTopic, editTalk, deletePost } from "../../../../features/talks/talks.ts";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!match(params.talk)) return empty(404);
  const data = await thread(locals.viewer, params.talk);
  return data ? Response.json(data, { headers: noStore }) : empty(404);
};

export const PUT: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  if (!match(params.talk)) return empty(404);
  return command(request, readTopic, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      editTalk(talkRepository(undefined, undefined, locals.root.looker), viewer, id, params.talk, input),
    ),
  );
});

export const DELETE: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.talk)) return empty(404);
  return keyed(request, id => deletePost(talkRepository(), viewer, id, { talkId: params.talk }));
});
