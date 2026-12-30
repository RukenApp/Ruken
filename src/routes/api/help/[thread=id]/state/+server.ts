import { setState, helpCommand } from "../../../../../features/gethelp/gethelp.ts";
import type { RequestHandler } from "./$types";
import { signedInPrivately } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedInPrivately(async ({ request, params }, viewer) => {
  return helpCommand(
    request,
    fields => {
      const { state } = fields;
      return Object.keys(fields).length === 1 && (state === "fixed" || state === "open") ? state : null;
    },
    (id, input) => setState(viewer, id, params.thread, input),
  );
});
