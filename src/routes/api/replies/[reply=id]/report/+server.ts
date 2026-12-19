import type { RequestHandler } from "./$types";
import { match } from "../../../../../params/id.ts";
import { empty, noStore, command, keyed } from "../../../../../features/actions/actions.ts";
import { talkRepository, readReport, reportPost } from "../../../../../features/talks/talks.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.reply)) return empty(404);
  return command(request, readReport, (id, input) =>
    reportPost(talkRepository(), viewer, id, { replyId: params.reply }, input));
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.reply)) return empty(404);
  return keyed(request, id =>
    reportPost(talkRepository(), viewer, id, { replyId: params.reply }, null));
};
