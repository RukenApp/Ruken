import { write, helpCommand, readWords } from "../../../../../features/gethelp/gethelp.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import type { RequestHandler } from "./$types";
import { signedInPrivately } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, locals, params }, viewer) => {
  return helpCommand(
    request,
    fields => {
      return Object.keys(fields).length === 1 ? readWords(fields.words) : null;
    },
    (id, input) =>
      andLook(locals.root, viewer.userId, write(viewer, id, params.thread, input, undefined, locals.root.looker)),
  );
});
