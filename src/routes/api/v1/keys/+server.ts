import type { RequestEvent } from "@sveltejs/kit";
import { historyOpen, isRole, mayPress } from "../../../../features/studios/studios.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { pickHelperWords } from "../../../../lib/words/helpers/index.ts";
import { pickHistoryWords } from "../../../../lib/words/history/index.ts";
import { api, Answered, maker, problem, readJson } from "../api.server.ts";

const w = pickHelperWords("en");

/** Someone's own keys for the maker they work for now. Only a computer they let do everything gets here: a key with a role can't make or remove one. */
async function keysOf(event: RequestEvent) {
  const { service, personId, teams } = await maker(event);
  if (!historyOpen(event.locals.root)) throw new Answered(problem(404, pickHistoryWords("en").wrong.closed));
  const makerId = teams.find(one => one.working)?.id ?? personId;
  return { service, personId, makerId, keys: await service.helperKeysOf(personId, makerId) };
}
const said = (keys: Awaited<ReturnType<typeof keysOf>>["keys"]) => ({
  none: w.cli.none,
  keys: keys.map(({ name, role, stopped, createdAt, lastUsedAt }) => {
    const now = systemClock.epochMs();
    return {
      name,
      role: w.role[role],
      used: stopped
        ? w.page.stopped
        : lastUsedAt
          ? w.page.used(w.ago(now - +lastUsedAt))
          : w.page.unused(w.ago(now - +createdAt)),
    };
  }),
});

export const GET = api(async event => Response.json(said((await keysOf(event)).keys)));

/** `{ do: "make", name, role }` shows the key once. `{ do: "remove", name }` ends one. Only the site makes one that does all an Owner may. */
export const POST = api(async event => {
  const { service, personId, makerId, keys } = await keysOf(event),
    { do: what, name, role } = (await readJson(event.request)) ?? {};
  if (!(await mayPress(personId))) return problem(429, w.wrong.many);
  if (typeof name !== "string") return problem(400, w.wrong.name);
  if (what === "make") {
    if (typeof role !== "string" || !isRole(role) || role === "owner") return problem(400, w.cli.role);
    const made = await service.makeHelperKey({ userId: personId, makerId, role, name });
    return made.key === undefined
      ? problem(409, w.wrong[made.problem])
      : Response.json({ key: made.key, said: w.page.made });
  }
  if (what !== "remove") return problem(400, w.wrong.failed);
  const found = keys.filter(key => key.name.toLowerCase() === name.trim().toLowerCase());
  if (!found.length) return problem(404, w.cli.noKey);
  if (found.length > 1) return problem(409, w.cli.two);
  await service.removeHelperKey(personId, found[0]!.id);
  return Response.json({ said: w.remove.done });
});
