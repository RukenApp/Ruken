import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { actionRepository, command } from "../../../../../features/actions/actions.ts";
import { readLimit, type LimitKind } from "../../../../../features/people/people.ts";

const noStore = { "cache-control": "private, no-store" };

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: noStore });
  const answer = await command(request, readLimit, (id, { on }) => actionRepository().save(viewer, id, {
    kind: "person-limit", handle: params.handle, limit: params.kind as LimitKind, on,
  }));
  answer.headers.set("cache-control", noStore["cache-control"]);
  return answer;
};
