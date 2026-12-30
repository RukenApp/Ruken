import type { RequestHandler } from "./$types";
import { match } from "../../../../params/id.ts";
import { empty, noStore, command, keyed } from "../../../../features/actions/actions.ts";
import { andLook } from "../../../../features/looks/looks.ts";
import { talkRepository, readEdit, editReply, deletePost } from "../../../../features/talks/talks.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.reply)) return empty(404);
  return command(request, readEdit, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      editReply(talkRepository(undefined, undefined, locals.root.looker), viewer, id, params.reply, input),
    ),
  );
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.reply)) return empty(404);
  return keyed(request, id => deletePost(talkRepository(), viewer, id, { replyId: params.reply }));
};
