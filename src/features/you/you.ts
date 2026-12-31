import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { systemClock } from "../../lib/clock.ts";
import { chipsOf, markedGames, wishlistOf, type Player } from "../actions/actions.ts";
import { gameCards, makerGameCount } from "../games/games.ts";
import { playedBy } from "../play/play.ts";
import { playtestsOf } from "../playtest/playtest.ts";
import { sentBy } from "../sends/sends.ts";
import { ownedExtras } from "../store/store.ts";
import { markedPosts } from "../creators/creators.ts";

/** `early` is whether wishlists and playtests are there. */
export async function library(
  viewer: Player,
  opensAt: Date | null,
  now = new Date(systemClock.epochMs()),
  early = true,
) {
  const [history, wishes, playtests] = await Promise.all([
    playedBy(viewer.userId),
    early ? wishlistOf(viewer) : [],
    early ? playtestsOf(viewer, opensAt, now) : [],
  ]);
  const ids = [...history.map(row => row.gameId), ...wishes.map(row => row.game.id), ...playtests.map(row => row.id)];
  const cards = await gameCards(viewer, [...new Set(ids)], true);
  const played = history.flatMap(({ gameId, seconds, lastPlayed }) => {
    const card = cards.get(gameId);
    return card ? [{ ...card, seconds, lastPlayed }] : [];
  });
  const wishlist = wishes.map(({ game: { id, name, slug, releasedAt } }) => ({
    name,
    slug,
    poster: cards.get(id)?.poster ?? null,
    release: releasedAt && releasedAt > now ? releasedAt : null,
  }));
  return {
    now,
    played,
    wishlist,
    playtests: playtests.map(({ id, ...game }) => ({ ...game, poster: cards.get(id)?.poster ?? null })),
  };
}

/** The games they played last that can still be played, newest first. */
export async function lastPlayed(viewer: Player, most: number) {
  const history = await playedBy(viewer.userId);
  const cards = await gameCards(
    viewer,
    history.map(({ gameId }) => gameId),
  );
  return history
    .flatMap(({ gameId }) => {
      const { name, slug, poster } = cards.get(gameId) ?? {};
      return name && slug ? [{ name, slug, poster: poster ?? null }] : [];
    })
    .slice(0, most);
}

/**
 * What a person bought, also from a game or a maker that is gone. A game above their age is left out until they are old enough,
 * and `older` says that something is.
 * Null is no such page: they never bought anything, and nobody can buy yet.
 */
export async function owned(viewer: Player, buying: boolean, now = new Date(systemClock.epochMs())) {
  const bought = await ownedExtras(viewer.userId);
  if (!bought.length && !buying) return null;
  const cards = await gameCards(viewer, [...new Set(bought.map(row => row.gameId))], true);
  const rows = bought.flatMap(({ gameId, ...row }) => {
    const game = cards.get(gameId);
    return game ? [{ ...row, game }] : [];
  });
  return { now, rows, older: rows.length < bought.length };
}

/** What the You page's row says: how many extras, or a null count when all of them are for when the person is older. */
export async function ownedRow(viewer: Player, buying: boolean) {
  const mine = await owned(viewer, buying);
  return mine && { count: mine.rows.length || (mine.older ? null : 0) };
}

export async function home(viewer: Player, opensAt: Date | null, early = true) {
  const [{ played, wishlist, playtests }, games] = await Promise.all([
    library(viewer, opensAt, undefined, early),
    makerGameCount(viewer.userId),
  ]);
  const recent = played.filter(game => game.slug).slice(0, 6);
  const available = new Set([...played, ...wishlist, ...playtests].flatMap(game => (game.slug ? [game.slug] : [])));
  const count = available.size + played.filter(game => !game.slug).length;
  return { recent, count, maker: games > 0 };
}

const marks = { saved: "save", liked: "like", reposts: "repost" } as const;
export async function list(
  viewer: Player,
  tab: keyof typeof marks | "sent",
  reader?: Parameters<typeof markedPosts>[0],
) {
  const [rows, posts] = await Promise.all([
    tab === "sent"
      ? sentBy(viewer).then(sent => sent.map(row => ({ ...row, at: 0 })))
      : markedGames(viewer, marks[tab]).then(games =>
          games.map(({ game, madeAt }) => ({ id: game.id, friends: 0, at: madeAt.getTime() })),
        ),
    tab !== "sent" && reader ? markedPosts(reader, viewer, marks[tab]) : [],
  ]);
  const cards = await gameCards(
    viewer,
    rows.map(row => row.id),
  );
  const games = rows.flatMap(({ id, friends, at }) => {
    const card = cards.get(id);
    return card?.slug ? [{ at, tile: { ...card, slug: card.slug, friends } }] : [];
  });
  return [...games, ...posts.map(({ at, ...tile }) => ({ at: at.getTime(), tile }))]
    .sort((a, b) => b.at - a.at)
    .map(row => row.tile);
}

export async function preferences(viewer: Player, languages: string[] = []) {
  const labels: Record<string, string> = pickMakerWords(languages).questions.kinds;
  return (await chipsOf(viewer)).flatMap(({ id, direction, kind, value, game, maker }) => {
    const name = kind === "game" ? game?.name : kind === "maker" ? maker?.makerPage?.name : (labels[value] ?? value);
    return name ? [{ id, name, direction }] : [];
  });
}
