import { Temporal } from "@js-temporal/polyfill";
import { CALENDAR_ZONE, systemClock } from "../../lib/clock.ts";
import { firstUnanswered, mergedAnswers, type MakerGame, type makerGames } from "../games/games.ts";
import type { GameRow } from "./answers.ts";

export function gameRows(games: Awaited<ReturnType<typeof makerGames>>, clock = systemClock): GameRow[] {
  return games.map(game => {
    const { slug, name, state, releasedAt } = game;
    const next = state === "draft" ? firstUnanswered(game) : null;
    const mark = state === "draft" ? "draft" : state === "waiting" ? "waiting" : state === "sent_back" ? "sentBack"
      : state === "live" ? game.pendingSince ? "held" : game.toFix.length ? "sentBack" : "live"
      : state === "taken_down" ? "refused" : "off";
    return { slug, name, mark, next, update: state === "live",
      soon: releasedAt && +releasedAt > clock.epochMs() ? releasedAt : null };
  });
}

export function editorValues(game: MakerGame) {
  const g = { ...game, ...mergedAnswers(game) };
  return {
    slug: g.slug, draft: g.state === "draft", name: g.name, oneLine: g.oneLine ?? "", about: g.about ?? "",
    repoFullName: g.repoFullName ?? "", repoBranch: g.repoBranch ?? "", repoFolder: g.repoFolder,
    madeWith: g.madeWith ?? "", hosts: g.connectHosts.join("\n"), copied: !!g.newestPullId && !g.pullProblem,
    refusal: g.pullProblem, kind: [...g.genres, ...g.moods], controls: g.controls, playerModes: g.playerModes,
    serverAreas: g.serverAreas, languages: g.languages, goodToKnow: g.goodToKnow, playsOffline: g.playsOffline,
    contentAnswers: g.contentAnswers, contentNote: g.contentNote ?? "",
    release: g.releasedAt ? Temporal.Instant.fromEpochMilliseconds(+g.releasedAt).toZonedDateTimeISO(CALENDAR_ZONE)
      .toPlainDateTime().toString({ smallestUnit: "minute" }) : null,
  };
}
