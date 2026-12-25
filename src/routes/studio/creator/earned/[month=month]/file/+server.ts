import { gate } from "../../../../../../features/creators/creators.ts";
import { moneyOn, StatementChanged, tellChanged, toMonth } from "../../../../../../features/money/money.ts";
import { earnedMonth } from "../../../../../../features/money/store/creator-earned.ts";
import { wantedLanguages } from "../../../../../../features/shell/languages.ts";
import { earnedFile } from "../../../../../../features/studio/studio.ts";
import { pickMoneyWords } from "../../../../../../lib/words/money/index.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
export const GET: RequestHandler = async ({ locals, params, request, cookies }) => {
  if (!gate(locals.root, "/studio/creator/earned/[month=month]/file")) return new Response(null, { status: 404, headers: noStore });
  const page = locals.viewer && await earnedMonth(locals.viewer.userId, toMonth(params.month), moneyOn(locals.root)).catch((cause: unknown) => {
    if (!(cause instanceof StatementChanged)) throw cause;
    tellChanged([cause.statement ?? "unknown"]);
    return new Response(null, { status: 503, headers: noStore });
  });
  if (page instanceof Response) return page;
  if (!page) return new Response(null, { status: 404, headers: noStore });
  const w = pickMoneyWords([cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))]);
  const { name, body } = earnedFile(page, w);
  return new Response(body, { headers: { ...noStore, "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="' + name + '"' } });
};
