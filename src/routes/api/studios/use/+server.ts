import type { RequestHandler } from "./$types";
import { useAs, usingOpen } from "../../../../features/studios/studios.ts";
import { pressed } from "../press.server.ts";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";
import { empty } from "../../../../features/actions/actions.ts";

/** Says which studio they use Ruken as from now on, on this phone or computer. Null is themselves. */
export const PUT: RequestHandler = fromHerePrivately(async event => {
  if (!usingOpen(event.locals.root)) return empty(404);
  return pressed(event, (person, { studio, ...more }) =>
    (studio === null || typeof studio === "string") && !Object.keys(more).length ? useAs(person, studio) : null,
  );
});
