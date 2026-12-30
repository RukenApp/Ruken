import { gate } from "../../../../../../features/creators/creators.ts";
import { moneyOn, StatementChanged, tellChanged, toMonth } from "../../../../../../features/money/money.ts";
import { earnedMonth } from "../../../../../../features/money/store/creator-earned.ts";
import { languageOfRequest } from "../../../../../../features/shell/languages.ts";
import { earnedFile } from "../../../../../../features/studio/studio.ts";
import { pickMoneyWords } from "../../../../../../lib/words/money/index.ts";
import type { RequestHandler } from "./$types";
import { privately } from "../../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = async ({ locals, params, request, cookies }) => {
  if (!gate(locals.root, "/studio/creator/earned/[month=month]/file"))
    return new Response(null, { status: 404, headers: privately });
  const page =
    locals.viewer &&
    (await earnedMonth(locals.viewer.userId, toMonth(params.month), moneyOn(locals.root)).catch((cause: unknown) => {
      if (!(cause instanceof StatementChanged)) throw cause;
      tellChanged([cause.statement ?? "unknown"]);
      return new Response(null, { status: 503, headers: privately });
    }));
  if (page instanceof Response) return page;
  if (!page) return new Response(null, { status: 404, headers: privately });
  const w = pickMoneyWords(languageOfRequest(request, cookies));
  const { name, body } = earnedFile(page, w);
  return new Response(body, {
    headers: {
      ...privately,
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="' + name + '"',
    },
  });
};
