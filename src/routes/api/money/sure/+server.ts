import type { RequestHandler } from "./$types";
import { press, texts } from "../pay.server.ts";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";

/** "Is it you?": their password, or a code. The answer to either is a proof that lasts ten minutes. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, getClientAddress }) => {
  return press(
    request,
    locals,
    fields =>
      texts(fields, "password") ??
      texts(fields, "code") ??
      (fields.text === true && Object.keys(fields).length === 1 ? { text: true as const } : null),
    (ways, who, said) => ways.sure(who, getClientAddress(), said),
  );
});
