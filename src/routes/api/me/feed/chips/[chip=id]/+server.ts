import type { RequestHandler } from "./$types";
import { match } from "../../../../../../params/id.ts";
import { empty, noStore, actionRepository, keyed } from "../../../../../../features/actions/actions.ts";

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!match(params.chip)) return empty(404);
  return keyed(request, id => actionRepository().save(viewer, id, { kind: "delete-chip", chipId: params.chip }));
};
