import type { RequestHandler } from "./$types";
import { empty, noStore, actionRepository, command, readSwitch } from "../../../../../features/actions/actions.ts";

export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return command(request, readSwitch, (id, on) => actionRepository().save(viewer, id, { kind: "learning", on }));
};
