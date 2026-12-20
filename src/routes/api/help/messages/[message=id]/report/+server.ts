import type { RequestHandler } from "./$types";
import { empty, noStore, helpCommand, readReport, report } from "../../../../../../features/gethelp/gethelp.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return helpCommand(request, readReport, (id, input) => report(viewer, id, params.message, input.reason, input.note));
};
