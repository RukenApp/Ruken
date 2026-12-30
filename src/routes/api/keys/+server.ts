import type { RequestHandler } from "./$types";
import { accountsOf, roleFor } from "../../../features/accounts/accounts.ts";
import { setGitHubSend } from "../../../features/gamefiles/gamefiles.ts";
import { historyOpen, isRole, mayPress } from "../../../features/studios/studios.ts";
import { empty, fieldsOf } from "../../../features/actions/actions.ts";
import { systemClock } from "../../../lib/clock.ts";

const noStore = { "cache-control": "private, no-store" };
const say = (body: object) => Response.json(body, { headers: noStore });
const shut = (response: Response) => {
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
};

/**
 * What someone does with their own keys, and with what GitHub sends, for the maker that `as` names: a studio, or `me`. Someone who only sees
 * numbers there may have a key too, so this address isn't one of those that act for a studio.
 */
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!historyOpen(locals.root)) return shut(empty(404));
  if (!locals.person) return shut(empty(locals.held ? 403 : 401));
  const { userId } = locals.person,
    fields = await fieldsOf(request);
  if (fields instanceof Response) return shut(fields);
  if (!(await mayPress(userId))) return say({ problem: "many" });
  const { do: what, as, id, name, role, on } = fields,
    makerId = as === "me" ? userId : as,
    accounts = accountsOf(locals.root);
  if (typeof makerId !== "string") return shut(empty(400));
  const is = await roleFor(undefined, systemClock, userId, makerId);
  if (what === "remove" && typeof id === "string") {
    await accounts.removeHelperKey(userId, id);
    return say({ done: true });
  }
  if (!is) return say({ problem: "gone" });
  if (what === "make" && typeof name === "string" && typeof role === "string" && isRole(role))
    return say(await accounts.makeHelperKey({ userId, makerId, role, name }));
  if (what === "github" && typeof on === "boolean") {
    if (is !== "owner") return say({ problem: "gone" });
    await setGitHubSend(makerId, on ? userId : null, new Date(systemClock.epochMs()));
    return say({ done: true });
  }
  return shut(empty(400));
};
