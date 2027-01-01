import type { RequestHandler } from "./$types";
import { lookSoon } from "../../../features/looks/looks.ts";
import { mayUse, startStudio, useAs, workIn } from "../../../features/studios/studios.ts";
import { pressed, texts } from "./press.server.ts";
import { fromHerePrivately } from "../../../lib/server/from-here.ts";

/** Starts a studio. */
export const POST: RequestHandler = fromHerePrivately(async event => {
  return pressed(event, async ({ userId }, fields) => {
    const input = texts(fields, "name", "handle"),
      { root } = event.locals;
    if (!input) return null;
    const said = await startStudio(userId, input.name, input.handle, root.looker);
    if ("id" in said) {
      lookSoon(root, said.id);
      // Whoever uses another studio here goes on as the new one, which their Studio opens at.
      if (event.locals.using) await useAs(event.locals.person!, said.id);
    }
    return said;
  });
});

/**
 * Says which studio they work in now. Null is their own. Someone who uses Ruken as another studio here goes on as this one, or as themselves
 * where they can't use it, so the Studio and the rest of Ruken never show two.
 */
export const PUT: RequestHandler = fromHerePrivately(async event => {
  const { person, using } = event.locals;
  return pressed(event, async ({ userId, teams }, { studio, ...more }) => {
    if ((studio !== null && typeof studio !== "string") || Object.keys(more).length) return null;
    const said = await workIn(userId, studio);
    if ("done" in said && using && using.id !== studio) {
      const next = teams?.find(({ id }) => id === studio);
      await useAs(person!, next && mayUse(next) ? next.id : null);
    }
    return said;
  });
});
