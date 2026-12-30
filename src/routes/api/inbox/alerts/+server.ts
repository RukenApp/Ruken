import { command } from "../../../../features/actions/actions.ts";
import { ALERT_KINDS, empty, noStore, setAlert } from "../../../../features/inbox/inbox.ts";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  const response = await command(
    request,
    fields => {
      const kind = ALERT_KINDS.find(value => value === fields.kind);
      return kind && typeof fields.on === "boolean" && Object.keys(fields).length === 2
        ? { kind, on: fields.on }
        : null;
    },
    (id, { kind, on }) => setAlert(viewer, id, kind, on),
  );
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
};
