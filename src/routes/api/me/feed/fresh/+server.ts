import type { RequestHandler } from "./$types";
import { empty, noStore, actionRepository, keyed } from "../../../../../features/actions/actions.ts";

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return keyed(request, id => actionRepository().save(viewer, id, { kind: "fresh" }));
};
