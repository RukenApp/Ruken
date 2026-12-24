import { error } from "@sveltejs/kit";
import { gate } from "../../../../../../features/creators/creators.ts";
import { moneyOn, statementPage } from "../../../../../../features/money/money.ts";
import { wantedLanguages } from "../../../../../../features/shell/languages.ts";
import { moneyFormat, statementFile } from "../../../../../../features/studio/studio.ts";
import { pickMoneyWords } from "../../../../../../lib/words/money/index.ts";
import { shown } from "../../../reader.server.ts";
import type { RequestHandler } from "./$types";

/** A statement as a file, for the page to save. */
export const GET: RequestHandler = async ({ locals: { root, viewer }, params, request, cookies }) => {
  if (!moneyOn(root)) error(404);
  // The page asks for it, so nobody is sent to sign in: that page would be saved as the file.
  if (!viewer) error(401);
  const page = await shown(statementPage(params.statement, viewer.userId, undefined, gate(root, "pool")));
  if (!page) error(503);
  const w = pickMoneyWords([cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))]), { name, body } = statementFile(page, w, moneyFormat(w.locale));
  return new Response(body, { headers: { "cache-control": "private, no-store", "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"` } });
};
