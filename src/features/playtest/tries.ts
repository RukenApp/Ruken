import { systemClock } from "../../lib/clock.ts";
import { isTheirs, ownsAs } from "../accounts/accounts.ts";
import { createGames, GameError, ownGameOr404, testPlayPullId, type MakerGame } from "../games/games.ts";
import { eligible } from "./eligible.ts";
import { playtests } from "./service.ts";
import type { Player, TryStore } from "./ports.ts";
import { tryRepository } from "./repository.ts";

/** A try link works this long, and then its maker makes a new one. */
export const TRY_DAYS = 7;
const DAY_MS = 86_400_000;
const TOKEN = /^[a-z2-7]{10}$/;

/** Ten letters and digits that nobody mixes up, as someone may type them. It is no secret: the account decides who plays. */
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), b => "abcdefghijklmnopqrstuvwxyz234567"[b % 32]).join(
    "",
  );
}

/** The address a maker opens on a phone, or sends to their playtesters. */
export const tryPath = (token: string) => "/try/" + token;

export interface TryLink {
  token: string;
  /** Null once it has stopped working. */
  until: Date | null;
}

/** What someone who opens a try link gets. `stopped` is for an old link and an unknown one, and names nothing. Its maker makes a new one. */
export type Tried =
  | { to: "stopped" }
  | { to: "missing" }
  | { to: "renew"; /** Its try page, which sends them on to the game when it has nothing to try. */ slug: string }
  | { to: "own"; slug: string }
  | { to: "play"; slug: string; /** What an 18+ check says is in the files. */ marks: MakerGame["contentMarks"] }
  | { to: "page"; slug: string; /** The game isn't out, so its page says who can play it now. */ soon: boolean };

export function tries(
  { opensAt }: { opensAt: Date | null },
  now = new Date(systemClock.epochMs()),
  store: TryStore = tryRepository(),
) {
  const lasts = (madeAt: Date) => {
    const until = new Date(madeAt.getTime() + TRY_DAYS * DAY_MS);
    return until > now ? until : null;
  };
  const shown = ({ token, madeAt }: { token: string; madeAt: Date }): TryLink => ({ token, until: lasts(madeAt) });
  const make = async (gameId: string, old?: string) =>
    shown(await store.make(gameId, { token: newToken(), madeAt: now }, old));

  /** The game, for whoever made it: the person, or a studio they own. This address isn't in Studio, so nobody acts for one here yet. */
  async function ownGame(slug: string, viewer: Player) {
    for (const userId of ownsAs(viewer)) {
      const game = await ownGameOr404(createGames(), slug, userId).catch((cause: unknown) => {
        if (cause instanceof GameError && cause.status === 404) return null;
        throw cause;
      });
      if (game) return game;
    }
    return null;
  }

  return {
    /** Whether a game has files to try, and whether its playtesters may. */
    has: (game: MakerGame) => testPlayPullId(game) !== null,
    toPlaytesters: (game: MakerGame) => eligible(game, now, opensAt),
    /** The game's link, made on the first ask. One that stopped working is given as it is, so the page can say so. */
    async linkOf(game: Pick<MakerGame, "id">): Promise<TryLink> {
      const row = await store.linkOf(game.id);
      return row ? shown(row) : make(game.id);
    },
    /** A link that works: the one there is, or a new one once that has stopped. */
    async working(game: Pick<MakerGame, "id">): Promise<TryLink> {
      const link = await this.linkOf(game);
      return link.until ? link : make(game.id, link.token);
    },
    async open(token: string, viewer: Player): Promise<Tried> {
      const row = TOKEN.test(token) ? await store.find(token) : null;
      if (!row) return { to: "stopped" };
      const { slug, state } = row.game;
      const own = await ownGame(slug, viewer);
      if (!lasts(row.madeAt)) return own ? { to: "renew", slug } : { to: "stopped" };
      if (own) return { to: testPlayPullId(own) ? "own" : "renew", slug };
      if (state !== "live") return { to: "missing" };
      if ((await playtests({ opensAt }, undefined, now).viewOf(slug, viewer)).action === "play") {
        const { ageRating, contentMarks, heldContentMarks } = row.game;
        // The new files may hold more than the game that is live. "None of these" says nothing beside a mark.
        const marks = [...new Set([...(ageRating === "age_18" ? contentMarks : []), ...heldContentMarks])];
        return { to: "play", slug, marks: marks.length > 1 ? marks.filter(mark => mark !== "none") : marks };
      }
      // Someone on the team who only sees its numbers isn't a playtester to be, so its page has nothing to tell them.
      return { to: "page", slug, soon: eligible(row.game, now, opensAt) && !isTheirs(viewer, row.game.makerUserId) };
    },
  };
}
