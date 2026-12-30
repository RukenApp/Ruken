import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../features/accounts/accounts.ts";
import {
  empty,
  noStore,
  actionRepository,
  command,
  readSwitch,
  followMaker,
} from "../../../../../features/actions/actions.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!validHandle(params.handle)) return empty(404);
  return command(request, readSwitch, (id, on) => followMaker(actionRepository(), viewer, id, params.handle, on));
};
