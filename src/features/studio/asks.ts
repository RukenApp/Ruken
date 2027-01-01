import type { ChangesWords } from "../../lib/words/changes/index.ts";
import type { AskIn } from "../games/games.ts";
import type { MoneyNotice } from "./money/notices.ts";
import { askPath, askTitle, type AskRow } from "./rooms.ts";

export const askRow = ({ id, by, photo, game, award, language, back }: AskIn): AskRow => ({
  id,
  by,
  photo,
  game: game.name,
  slug: game.slug,
  first: game.state !== "live",
  award,
  language,
  back,
});
/** An ask as a row of the Studio inbox, already written, as money's rows are. It waits for whoever reads it. */
export function askNotice(one: AskIn, w: ChangesWords): MoneyNotice {
  const row = askRow(one);
  return {
    id: "ask:" + one.id,
    kind: "money",
    at: (one.backAt ?? one.at).toISOString(),
    fresh: true,
    title: askTitle(row, w),
    line: one.back ? one.back.words : w.needsLine,
    needs: w.look,
    href: askPath(row),
    icon: "info",
    face: (one.back ? one.back.by : one.by) ?? null,
    photo: one.photo,
  };
}
