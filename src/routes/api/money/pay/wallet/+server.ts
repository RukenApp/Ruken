import type { RequestHandler } from "./$types";
import { press, texts } from "../../pay.server.ts";

const noStore = { "cache-control": "private, no-store" };

/** Saves a wallet. With no proof it saves nothing, and answers whether it can be an address at all. */
export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return press(
    request,
    locals,
    fields => texts(fields, "address", "proof"),
    (ways, who, said) => ways.saveWallet(who, said),
  );
};
