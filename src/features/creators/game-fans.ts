import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { ownsAs, type Viewer } from "../accounts/accounts.ts";
import { apartOf } from "../people/people.ts";
import { fileAddress } from "./addresses.ts";
import { gate } from "./gates.ts";
import type { FanSetting, GameFans } from "./ports.ts";
import { postsOfGame } from "./posts.ts";
import { fanGame, takesFans } from "./store/settings.ts";

type Root = Pick<AppRoot, "auth">;
const shown = (root: Root) => (gate(root, "uploads") ? (gate(root, "streams") ? "both" : "clips") : "streams");
const person = async ({ userId, ageBand }: Viewer) => ({ userId, ageBand, apart: await apartOf(userId) });
const MOST = 12;

/** The maker sees only a count of clips they could open. Never describe the first twelve as the whole collection. */
export async function fanSetting(root: Root, viewer: Viewer, gameId: string): Promise<FanSetting | undefined> {
  if (!gate(root, "/api/make/[game]/fan-clips")) return;
  const kind = shown(root),
    on = await takesFans(gameId);
  if (!on || kind === "streams") return { kind, on, count: null };
  const clips = (await postsOfGame(root, await person(viewer), [gameId], MOST + 1)).filter(
    card => card.seen.kind === "clip",
  );
  return { kind, on, count: clips.length > MOST ? null : clips.length };
}

/** A game page is public, but each poster is signed for just this browser. */
export async function gameFans(
  root: Root,
  viewer: Viewer | null,
  slug: string,
  cookie: () => string | null,
): Promise<GameFans | null> {
  if (!gate(root, "/api/games/[slug]/fan-clips")) return null;
  const game = await fanGame(slug, viewer, new Date(systemClock.epochMs()));
  if (!game) return null;
  const mine = !!viewer && ownsAs(viewer).includes(game.makerUserId),
    { on } = game;
  if (!mine && !on) return null;
  const cards = on ? await postsOfGame(root, viewer && (await person(viewer)), [game.id], MOST) : [];
  const live = cards.flatMap(({ seen, creator, about }) =>
    seen.state === "live" && "place" in about && about.channel
      ? [{ post: seen.post, name: creator.name, place: about.place, watching: about.watching }]
      : [],
  );
  const clips = cards
    .filter(({ seen }) => seen.kind === "clip")
    .flatMap(({ seen, creator }) =>
      seen.files === "signed"
        ? [{ post: seen.post, name: creator.name, poster: fileAddress(root, seen, "poster.jpg", cookie()) }]
        : [],
    )
    .slice(0, MOST - live.length);
  return { slug, mine, on, kind: shown(root), clips, ...(live.length ? { live } : {}) };
}
