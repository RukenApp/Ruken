import type { RequestEvent } from "@sveltejs/kit";
import { quietTeam } from "../../../../../features/accounts/accounts.ts";
import {
  asksFor,
  askedOf,
  clearedHeld,
  GameError,
  gamesBy,
  mediaToOk,
  ownGameOr404,
  type Hand,
} from "../../../../../features/games/games.ts";
import { makingAchievements } from "../../../../../features/kit/kit.ts";
import { makingLanguages } from "../../../../../features/languages/languages.ts";
import { askRow, askTitle, changesIn, changeTitle, roomGame, summary } from "../../../../../features/studio/studio.ts";
import { handOf } from "../../../../../features/studios/studios.ts";
import { pickChangesWords } from "../../../../../lib/words/changes/index.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { pickWords } from "../../../../../lib/words/index.ts";
import { seenIn, sendGame } from "../../../send-game.server.ts";
import { api, mineProblem, problem } from "../../api.server.ts";
import { cli, person, pressBy, working } from "../studios-call.server.ts";

const w = pickChangesWords("en");

/** The studio they work in, and them in it. Null for someone who only sees its numbers. */
async function hands(event: RequestEvent) {
  const { userId, teams, scope } = await person(event),
    team = working(teams);
  return { userId, studio: team.id, hand: team.role === "numbers" ? null : handOf(userId, team, scope?.name)! };
}
async function gameOf(hand: Hand, studio: string, slug: unknown) {
  const games = gamesBy(hand);
  return { games, game: await ownGameOr404(games, typeof slug === "string" ? slug : "", studio) };
}

/** What waits for an Owner's yes in the studio they work in, or with `game` what someone changed there, as the page about it says it. */
export const GET = api(async event => {
  const { studio, hand } = await hands(event),
    slug = event.url.searchParams.get("game");
  if (!hand) return problem(403, cli.numbersOnly);
  if (slug === null)
    return Response.json({
      none: w.cli.none,
      changes: (await asksFor(studio, hand)).map(one => {
        return {
          title: askTitle(askRow(one), w),
          game: one.game.slug,
          achievement: one.award?.code ?? null,
          language: one.language,
          back: one.back?.words ?? null,
        };
      }),
    });
  const { game } = await gameOf(hand, studio, slug),
    asked = await askedOf(game);
  if (!asked?.waits) return problem(409, w.wrong.gone);
  const { parts } = roomGame(game),
    media = await mediaToOk(game),
    live = game.state === "live",
    p = w.page,
    maker = pickMakerWords("en");
  const rows = changesIn(
    { live, parts, before: summary({ ...game, ...clearedHeld }), after: summary(game) },
    pickWords("en"),
    maker,
  );
  const at = (path: string | null) => path && event.url.origin + path;
  const added = (label: string, after: string) => ({ label, before: null, after });
  const looks = ({ colours, font }: NonNullable<typeof media.look>["now"]) =>
    [...colours, maker.look.fonts[font]].join(", ");
  const lines = [
    ...rows.map(({ label, before, after }) => ({
      label,
      before: before === "" ? p.empty : before,
      after: after || p.empty,
    })),
    ...(media.look ? [{ label: p.colours, before: looks(media.look.now), after: looks(media.look.next) }] : []),
    ...(media.banner ? [{ label: p.banner, before: at(media.banner.now), after: at(media.banner.next)! }] : []),
    ...media.clips.map(({ video, was }, n) => ({
      label: p.clip(n + 1),
      before: was && (at(was.video) ?? p.getting),
      after: at(video) ?? p.getting,
    })),
    ...media.pictures.map(({ src, alt, was }, n) => ({
      label: p.see(n + 1),
      before: was && `${at(was.src)} ${was.alt}`.trim(),
      after: `${at(src)} ${alt}`.trim(),
    })),
    ...media.posts.map(({ title, body, picture, was, tells }) => ({
      label: p.post(title),
      before: was && [was.title, was.body, at(was.picture)].filter(Boolean).join("\n"),
      after: [body, at(picture) ?? (was?.picture ? p.noPicture : null), tells && p.tells].filter(Boolean).join("\n"),
    })),
    ...(game.pendingPullId && game.pendingPullId !== game.livePullId ? [added(p.files, "")] : []),
  ];
  return Response.json({
    title: changeTitle(asked.ask, live, game.name, w),
    seen: game.changedAt?.toISOString() ?? null,
    lines,
  });
});

/** An Owner's yes to the very version they read, or why it goes back. */
export const POST = api(async event => {
  const { userId, studio, hand } = await hands(event);
  if (!hand || hand.edits) return problem(403, w.wrong.owner);
  const { do: what, game: slug, seen, mine, words, achievement, language } = await pressBy(event, userId),
    { games, game } = await gameOf(hand, studio, slug),
    at = seenIn(seen);
  if (what === "ok" && at !== undefined) {
    try {
      await sendGame(event.locals.root, games, game, at, { asked: true, mine });
    } catch (error) {
      const whose = error instanceof GameError && mineProblem(error);
      if (whose) return whose;
      throw error;
    }
    return Response.json({ said: w.cli.ok(game.name) });
  }
  if (what !== "send-back") return problem(400, pickMakerWords("en").questions.invalid);
  if (language !== undefined && typeof language !== "string")
    return problem(400, pickMakerWords("en").questions.invalid);
  if (language !== undefined) await makingLanguages(game, event.locals.root).sendBackAsk(language, words);
  else if (achievement === undefined) await games.sendBackAsk(game.slug, game.makerUserId, words);
  else if (typeof achievement === "string") await makingAchievements(game).sendBackAsk({ code: achievement }, words);
  else return problem(400, pickMakerWords("en").questions.invalid);
  return Response.json({ said: (await quietTeam(studio)) ? w.cli.back + " " + w.sendBack.quiet : w.cli.back });
});
