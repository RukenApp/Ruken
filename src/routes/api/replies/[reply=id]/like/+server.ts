import type { RequestHandler } from "./$types";
import { match } from "../../../../../params/id.ts";
import { empty, command, readSwitch } from "../../../../../features/actions/actions.ts";
import { talkRepository, likePost } from "../../../../../features/talks/talks.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.reply)) return empty(404);
  return command(request, readSwitch, (id, input) =>
    likePost(talkRepository(), viewer, id, { replyId: params.reply }, input),
  );
});
