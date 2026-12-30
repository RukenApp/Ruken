import type { RequestHandler } from "./$types";
import { press, texts } from "../../pay.server.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

/** "Yes, that's mine", about the wallet they were shown. */
export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  return press(
    request,
    locals,
    fields => texts(fields, "way", "proof"),
    (ways, who, said) => ways.confirm(who, said),
  );
});
