import type { RequestHandler } from "./$types";
import { lookSoon } from "../../../features/looks/looks.ts";
import { startStudio, workIn } from "../../../features/studios/studios.ts";
import { pressed, texts } from "./press.server.ts";
import { fromHerePrivately } from "../../../lib/server/from-here.ts";

/** Starts a studio. */
export const POST: RequestHandler = fromHerePrivately(async event => {
  return pressed(event, async ({ userId }, fields) => {
    const input = texts(fields, "name", "handle"),
      { root } = event.locals;
    if (!input) return null;
    const said = await startStudio(userId, input.name, input.handle, root.looker);
    if ("id" in said) lookSoon(root, said.id);
    return said;
  });
});

/** Says which studio they work in now. Null is their own. */
export const PUT: RequestHandler = fromHerePrivately(async event => {
  return pressed(event, ({ userId }, { studio, ...more }) =>
    (studio === null || typeof studio === "string") && !Object.keys(more).length ? workIn(userId, studio) : null,
  );
});
