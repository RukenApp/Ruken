import { write, empty, helpCommand, noStore, readWords } from "../../../../../features/gethelp/gethelp.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(
    request,
    fields => {
      return Object.keys(fields).length === 1 ? readWords(fields.words) : null;
    },
    (id, input) =>
      andLook(locals.root, viewer.userId, write(viewer, id, params.thread, input, undefined, locals.root.looker)),
  );
};
