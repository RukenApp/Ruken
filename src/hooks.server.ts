// Every request starts here: the composition root builds the request's Root from the Worker's bindings, and the
// request gets its own database connection, closed after its answer has gone (src/lib/server/db.ts).
import type { Handle } from "@sveltejs/kit/hooks";
import { databasePerRequest } from "./lib/server/db.ts";
import { rootOf } from "./lib/server/root.ts";

export const handle: Handle = ({ event, resolve }) => {
  const { root, client, afterAnswer } = rootOf();
  event.locals.root = root;
  return databasePerRequest(client, afterAnswer)({ event, resolve });
};
