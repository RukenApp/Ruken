import { command } from "../../../../features/actions/actions.ts";
import { ALERT_KINDS, noStore, setAlert } from "../../../../features/inbox/inbox.ts";
import type { RequestHandler } from "./$types";
import { signedInPrivately } from "../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedInPrivately(async ({ request }, viewer) => {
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
});
