import type { RequestHandler } from "./$types";
import { FORM_DONE } from "../../../../features/studio/studio.ts";
import { press, texts } from "../pay.server.ts";
import { fromHerePrivately } from "../../../../lib/server/from-here.ts";

/** Opens the tax form for where they pay tax. Ruken keeps that, and nothing they write in the form. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, url, locals }) => {
  return press(
    request,
    locals,
    fields => {
      const said = texts(fields, "where", "proof");
      return said && (said.where === "us" || said.where === "other")
        ? ({ where: said.where, proof: said.proof } as const)
        : null;
    },
    (ways, who, { where, proof }) => ways.openTax(who, { where, back: url.origin + FORM_DONE, proof }),
  );
});
