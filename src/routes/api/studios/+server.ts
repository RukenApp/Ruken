import type { RequestHandler } from "./$types";
import { lookSoon } from "../../../features/looks/looks.ts";
import { startStudio, workIn } from "../../../features/studios/studios.ts";
import { noStore, pressed, texts } from "./press.server.ts";

/** Starts a studio. */
export const POST: RequestHandler = async event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return pressed(event, async ({ userId }, fields) => {
    const input = texts(fields, "name", "handle"),
      { root } = event.locals;
    if (!input) return null;
    const said = await startStudio(userId, input.name, input.handle, root.looker);
    if ("id" in said) lookSoon(root, said.id);
    return said;
  });
};

/** Says which studio they work in now. Null is their own. */
export const PUT: RequestHandler = async event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return pressed(event, ({ userId }, { studio, ...more }) =>
    (studio === null || typeof studio === "string") && !Object.keys(more).length ? workIn(userId, studio) : null,
  );
};
