import type { RequestHandler } from "./$types";
import { match } from "../../../../../params/id.ts";
import { empty, command, keyed } from "../../../../../features/actions/actions.ts";
import { talkRepository, readReport, reportPost } from "../../../../../features/talks/talks.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.reply)) return empty(404);
  return command(request, readReport, (id, input) =>
    reportPost(talkRepository(), viewer, id, { replyId: params.reply }, input),
  );
});

export const DELETE: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.reply)) return empty(404);
  return keyed(request, id => reportPost(talkRepository(), viewer, id, { replyId: params.reply }, null));
});
