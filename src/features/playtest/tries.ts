import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { createGames, GameError, ownGameOr404, testPlayPullId, type MakerGame } from "../games/games.ts";
import { eligible } from "./eligible.ts";
import { playtests } from "./service.ts";
import type { Player } from "./ports.ts";

/** A try link works this long, and then its maker makes a new one. */
export const TRY_DAYS = 7;
const DAY_MS = 86_400_000;
const TOKEN = /^[a-z2-7]{10}$/;

/** Ten letters and digits that nobody mixes up, as someone may type them. It is no secret: the account decides who plays. */
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), b => "abcdefghijklmnopqrstuvwxyz234567"[b % 32]).join("");
}

/** The address a maker opens on a phone, or sends to their playtesters. */
export const tryPath = (token: string) => "/try/" + token;

export interface TryLink {
  token: string;
  /** Null once it has stopped working. */
  until: Date | null;
}

/** What someone who opens a try link gets. `stopped` is for an old link and an unknown one, and names nothing. Its maker makes a new one. */
export type Tried = { to: "stopped" } | { to: "missing" } | { to: "renew"; slug: string } | { to: "own"; slug: string } | { to: "play"; slug: string }
  | { to: "page"; slug: string; /** The game isn't out, so its page says who can play it now. */ soon: boolean };

export function tries({ opensAt }: { opensAt: Date | null }, now = new Date(systemClock.epochMs())) {
  const lasts = (madeAt: Date) => {
    const until = new Date(madeAt.getTime() + TRY_DAYS * DAY_MS);
    return until > now ? until : null;
  };
  /** Two asks at once end with one link, which both are given: the first to be kept. */
  const make = async (gameId: string, old?: string): Promise<TryLink> => {
    const data = { token: newToken(), madeAt: now }, links = prisma().tryLink;
    if (old) await links.updateMany({ where: { gameId, token: old }, data });
    else await links.createMany({ data: { gameId, ...data }, skipDuplicates: true });
    const { token, madeAt } = await links.findUniqueOrThrow({ where: { gameId } });
    return { token, until: lasts(madeAt) };
  };

  return {
    /** Whether a game has files to try, and whether its playtesters may. */
    has: (game: MakerGame) => testPlayPullId(game) !== null,
    toPlaytesters: (game: MakerGame) => eligible(game, now, opensAt),
    /** The game's link, made on the first ask. One that stopped working is given as it is, so the page can say so. */
    async linkOf(game: Pick<MakerGame, "id">): Promise<TryLink> {
      const row = await prisma().tryLink.findUnique({ where: { gameId: game.id } });
      return row ? { token: row.token, until: lasts(row.madeAt) } : make(game.id);
    },
    /** A link that works: the one there is, or a new one once that has stopped. */
    async working(game: Pick<MakerGame, "id">): Promise<TryLink> {
      const link = await this.linkOf(game);
      return link.until ? link : make(game.id, link.token);
    },
    async open(token: string, viewer: Player): Promise<Tried> {
      const row = TOKEN.test(token) ? await prisma().tryLink.findUnique({
        where: { token }, select: { madeAt: true, game: { select: { slug: true, state: true, releasedAt: true, ageRating: true } } },
      }) : null;
      if (!row) return { to: "stopped" };
      const { slug, state } = row.game;
      const own = await ownGameOr404(createGames(), slug, viewer.userId).then(() => true, cause => {
        if (cause instanceof GameError && cause.status === 404) return false;
        throw cause;
      });
      if (!lasts(row.madeAt)) return own ? { to: "renew", slug } : { to: "stopped" };
      if (own) return { to: "own", slug };
      if (state !== "live") return { to: "missing" };
      if ((await playtests({ opensAt }, undefined, now).viewOf(slug, viewer)).action === "play") return { to: "play", slug };
      return { to: "page", slug, soon: eligible(row.game, now, opensAt) };
    },
  };
}
