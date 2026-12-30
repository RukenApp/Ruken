import { systemClock } from "../../../lib/clock.ts";
import { withReasons } from "../../checks/checks.ts";
import { megabytes } from "../../gamefiles/gamefiles.browser.ts";
import { editionsOf, isNewer, missingIn, type MakerGame } from "../../games/games.ts";
import type { MyEdition } from "./edition.ts";

/** Every version of a game that players pick, the oldest first, as its maker reads them. */
export async function myEditions(game: MakerGame, clock = systemClock): Promise<MyEdition[]> {
  const days = (at: Date | null) => at && Math.max(0, Math.floor((clock.epochMs() - +at) / 86_400_000));
  return (await withReasons(game, await editionsOf(game).list())).map(row => {
    const pull = row.newPull ?? row.livePull,
      out = !!row.livePullId;
    return {
      code: row.code,
      name: row.name,
      line: row.line,
      adults: row.adults,
      out,
      outDays: days(row.liveAt),
      sentDays: days(row.sentAt),
      state: row.state === "draft" && !isNewer(row) ? "live" : row.state,
      files: {
        repo: row.repoFullName,
        branch: row.repoBranch,
        folder: row.repoFolder,
        zip: row.zipName,
        size: pull && megabytes(Number(pull.totalBytes)),
      },
      age: row.ageRating,
      content: row.contentAnswers,
      note: row.contentNote ?? "",
      needs: missingIn(row, game),
      why: row.state === "sent_back" ? row.why : null,
    };
  });
}
