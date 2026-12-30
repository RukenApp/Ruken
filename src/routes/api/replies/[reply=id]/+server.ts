import type { RequestHandler } from "./$types";
import { match } from "../../../../params/id.ts";
import { empty, command, keyed } from "../../../../features/actions/actions.ts";
import { andLook } from "../../../../features/looks/looks.ts";
import { talkRepository, readEdit, editReply, deletePost } from "../../../../features/talks/talks.ts";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  if (!match(params.reply)) return empty(404);
  return command(request, readEdit, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      editReply(talkRepository(undefined, undefined, locals.root.looker), viewer, id, params.reply, input),
    ),
  );
});

export const DELETE: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.reply)) return empty(404);
  return keyed(request, id => deletePost(talkRepository(), viewer, id, { replyId: params.reply }));
});
