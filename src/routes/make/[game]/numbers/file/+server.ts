import { error } from "@sveltejs/kit";
import { languageOfRequest } from "../../../../../features/shell/languages.ts";
import { numbersFile } from "../../../../../features/studio/studio.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { pickNumbersWords } from "../../../../../lib/words/numbers/index.ts";
import { pickSellingWords } from "../../../../../lib/words/selling/index.ts";
import { shownNumbers } from "../numbers.server.ts";
import type { RequestHandler } from "./$types";

/** What Numbers shows as a spreadsheet, for the page to save. */
export const GET: RequestHandler = async event => {
  const { locals, request, cookies } = event;
  // The page asks for it, so nobody is sent to sign in: that page would be saved as the file.
  if (!locals.viewer) error(401);
  const wanted = languageOfRequest(request, cookies);
  const { name, body } = numbersFile(
    await shownNumbers(event),
    {
      maker: pickMakerWords(wanted),
      selling: pickSellingWords(wanted),
      deep: pickNumbersWords(wanted),
    },
    locals.root.hides,
  );
  // `owned` has said that nothing keeps it.
  return new Response(body, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"` },
  });
};
