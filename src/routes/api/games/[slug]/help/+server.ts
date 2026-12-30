import { slugProblem } from "../../../../../features/games/games.ts";
import { ask, empty, helpCommand, offered, readWords } from "../../../../../features/gethelp/gethelp.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import type { RequestHandler } from "./$types";
import { signedInPrivately } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, locals, params }, viewer) => {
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
});
