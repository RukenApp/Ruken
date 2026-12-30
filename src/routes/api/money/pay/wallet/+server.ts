import type { RequestHandler } from "./$types";
import { press, texts } from "../../pay.server.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

/** Saves a wallet. With no proof it saves nothing, and answers whether it can be an address at all. */
export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  return press(
    request,
    locals,
    fields => texts(fields, "address", "proof"),
    (ways, who, said) => ways.saveWallet(who, said),
  );
});
