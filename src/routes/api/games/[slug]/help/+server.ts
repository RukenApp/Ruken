import { slugProblem } from "../../../../../features/games/games.ts";
import { ask, empty, helpCommand, noStore, offered, readWords } from "../../../../../features/gethelp/gethelp.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  return helpCommand(
    request,
    fields => {
      const topic = offered(fields.topic),
        words = readWords(fields.words);
      return topic && words && Object.keys(fields).length === 2 ? { topic, words } : null;
    },
    (id, input) =>
      andLook(
        locals.root,
        viewer.userId,
        ask(viewer, id, params.slug, input.topic, input.words, undefined, locals.root.looker),
      ),
  );
};
