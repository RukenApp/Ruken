import type { RequestHandler } from "./$types";
import { FORM_DONE } from "../../../../../features/studio/studio.ts";
import { press, texts } from "../../pay.server.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

/** Opens the provider's bank form. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, url, locals }) => {
  return press(
    request,
    locals,
    fields => texts(fields, "proof"),
    (ways, who, { proof }) => ways.openBank(who, { back: url.origin + FORM_DONE, proof }),
  );
});

/** The form is done. Its proof is the one that opening it answered. */
export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  return press(
    request,
    locals,
    fields => texts(fields, "proof"),
    (ways, who, { proof }) => ways.finishBank(who, { proof }),
  );
});
