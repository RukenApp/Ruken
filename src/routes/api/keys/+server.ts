import type { RequestHandler } from "./$types";
import { accountsOf, roleFor } from "../../../features/accounts/accounts.ts";
import { setGitHubSend } from "../../../features/gamefiles/gamefiles.ts";
import { historyOpen, isRole, mayPress } from "../../../features/studios/studios.ts";
import { empty, fieldsOf } from "../../../features/actions/actions.ts";
import { systemClock } from "../../../lib/clock.ts";
import { fromHerePrivately, privately } from "../../../lib/server/from-here.ts";

const say = (body: object) => Response.json(body, { headers: privately });
const shut = (response: Response) => {
  response.headers.set("cache-control", privately["cache-control"]);
  return response;
};

/**
 * What someone does with their own keys, and with what GitHub sends, for the maker that `as` names: a studio, or `me`. Someone who only sees
 * numbers there may have a key too, so this address isn't one of those that act for a studio.
 */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, getClientAddress }) => {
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
  if (what === "make" && typeof name === "string" && typeof role === "string" && isRole(role)) {
    const them = await accounts.credentials.isThem(locals.person, getClientAddress(), fields.password);
    if (them !== "ok") return say({ problem: them });
    return say(await accounts.makeHelperKey({ userId, makerId, role, name }));
  }
  if (what === "github" && typeof on === "boolean") {
    if (is !== "owner") return say({ problem: "gone" });
    await setGitHubSend(makerId, on ? userId : null, new Date(systemClock.epochMs()));
    return say({ done: true });
  }
  return shut(empty(400));
});
