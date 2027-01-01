import type { RequestHandler } from "./$types";
import { asStudio, mayUse, studiosOf, useAs, usingOpen } from "../../../../features/studios/studios.ts";
import { pressed } from "../press.server.ts";
import { inboxNew, inboxOptions } from "../../../../features/inbox/inbox.ts";
import type { Account } from "../../../../features/studios/studios.browser.ts";
import { emptyPrivately, fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";
import { empty } from "../../../../features/actions/actions.ts";

/** Whom they may use Ruken as: themselves first, then each studio they own or can edit, with what is new in each one's inbox. */
export const GET: RequestHandler = async ({ locals }) => {
  const { root, person, using } = locals;
  if (!usingOpen(root)) return emptyPrivately(404);
  if (!person) return emptyPrivately(401);
  const teams = person.teams?.filter(mayUse) ?? [],
    options = inboxOptions(root),
    [studios, own, ...news] = await Promise.all([
      studiosOf(person.userId, undefined, using?.id),
      inboxNew(person, options),
      ...teams.map(team => inboxNew(asStudio(person, team), options)),
    ]);
  const accounts = studios.flatMap(({ id, name, photo, role }): Account[] => {
    if (id === null) return [{ id, name, photo, role, now: !using, news: own }];
    const at = teams.findIndex(team => team.id === id);
    // One that Ruken paused isn't used by anyone, and isn't among their teams either.
    return at < 0 ? [] : [{ id, name, photo, role, now: using?.id === id, news: news[at]! }];
  });
  return Response.json({ accounts, starts: person.ageBand === "adult" }, { headers: privately });
};

/** Says which studio they use Ruken as from now on, on this phone or computer. Null is themselves. */
export const PUT: RequestHandler = fromHerePrivately(async event => {
  if (!usingOpen(event.locals.root)) return empty(404);
  return pressed(event, (person, { studio, ...more }) =>
    (studio === null || typeof studio === "string") && !Object.keys(more).length ? useAs(person, studio) : null,
  );
});
