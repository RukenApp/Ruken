import { isTheirs } from "../accounts/accounts.ts";
import { systemClock } from "../../lib/clock.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, ownGameOr404, setPlaytestAsking, visibleAges } from "../games/games.ts";
import { friendsOf } from "../sends/sends.ts";
import { eligible } from "./eligible.ts";
import { newLinkToken } from "./link.ts";
import { lookOf, NO_LOOK } from "./look.ts";
import type { Game, MakerAction, Player, PlayerAction, PlaytestStore, Room } from "./ports.ts";
import { playtestRepository, readPlaytests } from "./repository.ts";

export function computerPlaytests(root: { opensAt: Date | null }) {
  return playtests(root, playtestRepository(true));
}

export function playtests(
  { opensAt }: { opensAt: Date | null },
  store: PlaytestStore = playtestRepository(),
  now = new Date(systemClock.epochMs()),
  token = newLinkToken,
) {
  function visible(game: Game | null, viewer: Player | null): game is Game {
    return !!game?.ageRating && visibleAges(viewer).includes(game.ageRating) && eligible(game, now, opensAt);
  }

  async function viewOf(slug: string, viewer: Player | null) {
    const game = await store.game(slug, viewer?.userId);
    return visible(game, viewer)
      ? lookOf(game.playtesters[0] ?? null, {
          asking: game.playtestAsking,
          isMaker: isTheirs(viewer, game.makerUserId),
        })
      : NO_LOOK;
  }

  async function own(slug: string, userId: string) {
    const game = await ownGameOr404({ gameForMaker: name => store.game(name) }, slug, userId);
    if (!eligible(game, now, opensAt)) throw new GameError(pickMakerWords(asked()).questions.missing, 404);
    return game;
  }

  async function room(game: Game): Promise<Room> {
    const { slug, name, playtestAsking: asking } = game;
    return { slug, name, asking, ...(await store.people(game.id)) };
  }

  return {
    viewOf,
    async playtestBadgesForViewer(gameIds: string[], viewer: Player | null, at = now) {
      return new Set(gameIds.length ? await store.badges(gameIds, viewer, at, opensAt === null || at < opensAt) : []);
    },
    async change(slug: string, viewer: Player, action: PlayerAction) {
      const game = await store.game(slug, viewer.userId);
      if (!visible(game, viewer) || isTheirs(viewer, game.makerUserId) || (action === "ask" && !game.playtestAsking))
        return null;
      await store.change(game.id, viewer.userId, action, now);
      return viewOf(slug, viewer);
    },
    async openLink(value: string, viewer: Player) {
      const link = await store.resolve(value);
      if (!link) return null;
      const { game } = link;
      if (link.active && !isTheirs(viewer, game.makerUserId) && visible(game, viewer))
        await store.change(game.id, viewer.userId, "link", now);
      return game.slug;
    },
    /** `personId` is who opened it. In a studio, their own friends are the ones to ask. */
    async inviteRoom(slug: string, userId: string, personId = userId) {
      const game = await own(slug, userId);
      const [people, friends] = await Promise.all([store.people(game.id, true), friendsOf(personId)]);
      const playing = new Set(people.playing.map(person => person.handle));
      // Only mutual friends' handles belong in the browser.
      const mutual = new Set(friends.map(friend => friend.handle));
      for (const person of [...people.waiting, ...people.playing])
        if (!person.handle || !mutual.has(person.handle)) delete person.handle;
      return {
        room: { slug, name: game.name, asking: game.playtestAsking, ...people },
        friends: friends.map(friend => ({ ...friend, invited: playing.has(friend.handle) })),
      };
    },
    async pageFor(slug: string, userId: string) {
      return room(await own(slug, userId));
    },
    async manage(slug: string, userId: string, action: MakerAction) {
      const game = await own(slug, userId);
      if ("link" in action) return { token: await store.link(game.id, action.link === "new", now, token()) };
      if ("asking" in action) {
        await setPlaytestAsking(game.id, action.asking);
        game.playtestAsking = action.asking;
      } else await store.decide(game.id, action.id, action.action, now);
      return room(game);
    },
  };
}

export async function playtestsOf(viewer: Player, opensAt: Date | null, now: Date, read = readPlaytests) {
  const rows = await read(viewer);
  return rows
    .filter(({ game }) => eligible(game, now, opensAt))
    .map(({ game, state }) => ({ id: game.id, name: game.name, slug: game.slug, invited: state === "in" }));
}
