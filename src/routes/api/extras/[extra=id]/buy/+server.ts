import type { RequestHandler } from "./$types";
import { empty, fieldsOf, respond } from "../../../../../features/actions/actions.ts";
import { buy, readBuy, storePaymentsOf } from "../../../../../features/store/store.ts";

const noStore = { "cache-control": "private, no-store" };

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const response = await answer(request, locals, params.extra);
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
};

async function answer(request: Request, { root, viewer }: App.Locals, extra: string) {
  const payments = storePaymentsOf(root);
  // While buying isn't open, this is like any other address that doesn't exist.
  if (payments.name === "off") return empty(404);
  if (!viewer) return empty(401);
  const fields = await fieldsOf(request);
  if (fields instanceof Response) return fields;
  const ask = readBuy(fields);
  // Ruken's own switch for buying comes with Unit O.
  return ask ? respond(await buy(viewer, extra, ask, { payments, paused: false })) : empty(400);
}
