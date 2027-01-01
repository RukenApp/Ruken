import { Temporal } from "@js-temporal/polyfill";
import { CALENDAR_ZONE, systemClock } from "../../lib/clock.ts";
import {
  asksMine,
  firstUnanswered,
  mergedAnswers,
  type MakerGame,
  type makerGames,
  type Week,
} from "../games/games.ts";
import { refusalFor } from "../gamefiles/gamefiles.browser.ts";
import type { GameRow } from "./answers.ts";

export { changesIn, changeTitle, type Change } from "./said.ts";
export { tally, unanswered } from "./extras.ts";
export { awardTally, isFresh, nextStep } from "./awards.ts";
export { kitSetUp } from "./kit-lines.ts";
export { askNotice, askRow } from "./asks.ts";
export { askTitle } from "./rooms.ts";
export { typedLines } from "./history/told.ts";
export { didBy, readDid } from "./history/did.ts";
export { undoLine } from "./history/undo.ts";
export { myEditions } from "./versions/editions.ts";
export { newVersion, versionRows } from "./versions/rows.ts";
export { moneyNotice, shownUnder, type MoneyNotice } from "./money/notices.ts";
export { askProblem, earnedTitle, lineTitle, lineWords, moneyFormat } from "./money/written.ts";
export { moneyTold, sharesTold, statementTold } from "./money/told.ts";
export { earnedFile, statementFile } from "./money/statement-file.ts";
export { numbersFile } from "./numbers-file.ts";

export function gameRows(
  games: Awaited<ReturnType<typeof makerGames>>,
  weeks: ReadonlyMap<string, Week> = new Map(),
  clock = systemClock,
): GameRow[] {
  return games.map(game => {
    const { slug, name, state, releasedAt, poster, pendingSince, toFix } = game,
      week = weeks.get(game.id);
    const next = state === "draft" ? firstUnanswered(game) : null;
    const mark =
      state === "draft"
        ? "draft"
        : state === "waiting"
          ? "waiting"
          : state === "sent_back"
            ? "sentBack"
            : state === "live"
              ? game.pendingSince
                ? "held"
                : game.toFix.length
                  ? "sentBack"
                  : "live"
              : state === "taken_down"
                ? "refused"
                : "off";
    const soon = releasedAt && +releasedAt > clock.epochMs() ? releasedAt : null;
    return {
      slug,
      name,
      mark,
      next,
      update: state === "live",
      soon,
      poster,
      fixes: toFix.length,
      ...(mark === "live" && week && { people: soon ? week.wished : week.played }),
      ...(pendingSince && { waited: Math.max(0, clock.epochMs() - +pendingSince) }),
    };
  });
}

export function editorValues(game: MakerGame) {
  const g = { ...game, ...mergedAnswers(game) };
  return {
    slug: g.slug,
    draft: g.state === "draft",
    name: g.name,
    oneLine: g.oneLine ?? "",
    about: g.about ?? "",
    repoFullName: g.repoFullName ?? "",
    repoBranch: g.repoBranch ?? "",
    repoFolder: g.repoFolder,
    madeWith: g.madeWith ?? "",
    hosts: g.connectHosts.join("\n"),
    copied: !!g.newestPullId && !g.pullProblem,
    source: g.zipName ? ("zip" as const) : ("git" as const),
    zip: g.zipName && g.newestPullId && !g.pullProblem && !g.toFix.includes("files") ? { name: g.zipName } : null,
    refusal: g.pullProblem && refusalFor(g.pullProblem),
    kind: [...g.genres, ...g.moods],
    controls: g.controls,
    playerModes: g.playerModes,
    serverAreas: g.serverAreas,
    languages: g.languages,
    goodToKnow: g.goodToKnow,
    playsOffline: g.playsOffline,
    contentAnswers: g.contentAnswers,
    contentNote: g.contentNote ?? "",
    release: g.releasedAt
      ? Temporal.Instant.fromEpochMilliseconds(+g.releasedAt)
          .toZonedDateTimeISO(CALENDAR_ZONE)
          .toPlainDateTime()
          .toString({ smallestUnit: "minute" })
      : null,
  };
}

export function roomGame(game: MakerGame, clock = systemClock) {
  const { slug, name, state, everLive, releasedAt, pendingSince, heldAnswers } = game;
  const parts = Object.keys(heldAnswers ?? {}) as (keyof NonNullable<typeof heldAnswers>)[];
  // The terminal says the rating alone, without the answers it comes from.
  if (game.heldAgeRating && !parts.includes("age_rating")) parts.push("age_rating");
  const other =
    game.hasHeldMedia ||
    !!game.heldBannerKey ||
    !!(game.pendingPullId && game.pendingPullId !== game.livePullId && !heldAnswers?.files);
  return {
    slug,
    name,
    state,
    everLive,
    poster: game.poster,
    soon: releasedAt && +releasedAt > clock.epochMs() ? releasedAt : null,
    sent: !!pendingSince,
    parts,
    other,
    seen: game.changedAt?.toISOString() ?? null,
    asksMine: asksMine(game),
  };
}

export function summary(game: MakerGame) {
  const g = { ...game, ...mergedAnswers(game) };
  return {
    ...editorValues(game),
    age: g.ageRating,
    releasedAt: g.releasedAt,
    clips: g.clipCount,
    pictures: g.pictures,
    missing: firstUnanswered(g),
  };
}

export function updateForMaker(post: {
  id: string;
  title: string;
  body: string;
  pictureKey: string | null;
  heldTitle: string | null;
  heldBody: string | null;
  heldPictureKey: string | null;
  tellFollowers: boolean;
  waiting: boolean;
}) {
  return {
    id: post.id,
    tellFollowers: post.tellFollowers,
    title: post.heldTitle ?? post.title,
    body: post.heldBody ?? post.body,
    pictureKey: post.heldTitle ? post.heldPictureKey : post.pictureKey,
    waiting: post.waiting || !!post.heldTitle,
  };
}
export type { Closed } from "./extras.ts";
export { FORM_DONE } from "./money/form.ts";
export { readTestForm, testFormPage } from "./money/test-form.ts";
