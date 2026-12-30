import type { RequestHandler } from "./$types";
import { press, texts } from "../../pay.server.ts";
import { fromHerePrivately } from "../../../../../lib/server/from-here.ts";

/** Goes back to a bank or a wallet they saved before. One that said no needs the press that tries it again. */
export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  return press(
    request,
    locals,
    ({ tryAgain, ...fields }) => {
      const said = texts(fields, "way", "proof");
      return said && typeof tryAgain === "boolean" ? { ...said, tryAgain } : null;
    },
    (ways, who, said) => ways.useAgain(who, said),
  );
});
