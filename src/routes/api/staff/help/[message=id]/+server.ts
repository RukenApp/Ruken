import type { RequestHandler } from "./$types";
import { staffRolesOf } from "../../../../../features/accounts/accounts.ts";
import { mayReadReports } from "../../../../../features/checks/checks.ts";
import { empty, noStore, helpCommand, readDecision, decide } from "../../../../../features/gethelp/gethelp.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer || !mayReadReports(await staffRolesOf(viewer.userId))) return empty(404);
  return helpCommand(request, readDecision, (id, input) => decide(viewer.userId, id, params.message, input.decision, input.reason));
};
