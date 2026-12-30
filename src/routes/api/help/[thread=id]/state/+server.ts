import { setState, empty, helpCommand, noStore } from "../../../../../features/gethelp/gethelp.ts";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(
    request,
    fields => {
      const { state } = fields;
      return Object.keys(fields).length === 1 && (state === "fixed" || state === "open") ? state : null;
    },
    (id, input) => setState(viewer, id, params.thread, input),
  );
};
