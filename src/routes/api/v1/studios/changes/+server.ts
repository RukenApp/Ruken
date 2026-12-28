import type { RequestEvent } from "@sveltejs/kit";
import { asksFor, askedOf, clearedHeld, gamesBy, mediaToOk, ownGameOr404, type Hand } from "../../../../../features/games/games.ts";
import { makingAchievements } from "../../../../../features/kit/kit.ts";
import { askRow, askTitle, changesIn, roomGame, summary } from "../../../../../features/studio/studio.ts";
import { handOf } from "../../../../../features/studios/studios.ts";
import { pickChangesWords } from "../../../../../lib/words/changes/index.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { pickWords } from "../../../../../lib/words/index.ts";
import { seenIn, sendGame } from "../../../send-game.server.ts";
import { api, problem } from "../../api.server.ts";
import { cli, person, pressBy, working } from "../studios-call.server.ts";

const w = pickChangesWords("en");

/** The studio they work in, and them in it. Null for someone who only sees its numbers. */
async function hands(event: RequestEvent) {
  const { userId, teams } = await person(event), team = working(teams);
  return { userId, studio: team.id, hand: team.role === "numbers" ? null : handOf(userId, team)! };
}
async function gameOf(hand: Hand, studio: string, slug: unknown) {
  const games = gamesBy(hand);
  return { games, game: await ownGameOr404(games, typeof slug === "string" ? slug : "", studio) };
}

/** What waits for an Owner's yes in the studio they work in, or with `game` what someone changed there, as the page about it says it. */
export const GET = api(async event => {
  const { studio, hand } = await hands(event), slug = event.url.searchParams.get("game");
  if (!hand) return problem(403, cli.numbersOnly);
  if (slug === null) return Response.json({ none: w.cli.none, changes: (await asksFor(studio, hand)).map(one => {
    return { title: askTitle(askRow(one), w), game: one.game.slug, achievement: one.award?.code ?? null, back: one.back?.words ?? null };
  }) });
  const { game } = await gameOf(hand, studio, slug), asked = await askedOf(game);
  if (!asked?.ask || asked.ask.back) return problem(409, w.wrong.gone);
  const { parts } = roomGame(game), media = await mediaToOk(game), live = game.state === "live", p = w.page, maker = pickMakerWords("en");
  const rows = changesIn({ live, parts, before: summary({ ...game, ...clearedHeld }), after: summary(game) }, pickWords("en"), maker);
  const added = (label: string, after: string) => ({ label, before: null, after });
  const lines = [...rows.map(({ label, before, after }) => ({ label, before: before === "" ? p.empty : before, after: after || p.empty })),
    ...media.look ? [added(p.colours, [...media.look.next.colours, maker.look.fonts[media.look.next.font]].join(", "))] : [],
    ...media.banner ? [added(p.banner, event.url.origin + media.banner.next)] : [],
    ...media.clips.length ? [added(p.allClips, live ? p.clips(media.clips.length) : String(media.clips.length))] : [],
    ...media.pictures.map(({ src, alt }, n) => added(p.see(n + 1), `${event.url.origin}${src} ${alt}`.trim())),
    ...media.posts.map(({ title, body }) => added(p.post(title), body)),
    ...game.pendingPullId && game.pendingPullId !== game.livePullId ? [added(p.files, "")] : []];
  return Response.json({ title: (live ? w.title.page : w.title.first)(asked.ask.by, game.name), seen: game.changedAt?.toISOString() ?? null, lines });
});

/** An Owner's yes to the very version they read, or why it goes back. */
export const POST = api(async event => {
  const { userId, studio, hand } = await hands(event);
  if (!hand || hand.edits) return problem(403, w.wrong.owner);
  const { do: what, game: slug, seen, words, achievement } = await pressBy(event, userId), { games, game } = await gameOf(hand, studio, slug), at = seenIn(seen);
  if (what === "ok" && at !== undefined) {
    await sendGame(event.locals.root, games, game, at);
    return Response.json({ said: w.cli.ok(game.name) });
  }
  if (what !== "send-back") return problem(400, pickMakerWords("en").questions.invalid);
  if (achievement === undefined) await games.sendBackAsk(game.slug, game.makerUserId, words);
  else if (typeof achievement === "string") await makingAchievements(game).sendBackAsk({ code: achievement }, words);
  else return problem(400, pickMakerWords("en").questions.invalid);
  return Response.json({ said: w.cli.back });
});
