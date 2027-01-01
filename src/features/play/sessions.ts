import { placeOf } from "../../lib/server/rate-limit.ts";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { Clock } from "../../lib/clock.ts";
import { mayPlay, type PlayViewer } from "./may-play.ts";
import { passFor } from "./passes.ts";
import type { PlayLimiter, PlayRepository } from "./ports.ts";
import { BEAT_TOO_SOON_MS, PLAY_SESSION_LIFE_MS } from "./time.ts";

export const PLAY_STARTS_PER_ADDRESS = { max: 30, windowMs: 60_000 };
const sha256 = (text: string) => createHash("sha256").update(text).digest();

export interface PlaySettings {
  rateLimiter: PlayLimiter;
  passSecret: string;
  siteOrigin: string;
  address(name: string): string;
}

export function gameAddress(deps: Omit<PlaySettings, "rateLimiter">, publicId: string) {
  // A same-origin sandbox with both scripts and storage would let a game remove its sandbox.
  const name = `g-${publicId}`;
  const base = deps.address(name);
  if (!deps.passSecret.trim() || !URL.canParse(base) || !URL.canParse(deps.siteOrigin)) return null;
  const url = new URL(base);
  const local = url.hostname === "localhost" || url.hostname.endsWith(".localhost");
  const gameHost = url.hostname.startsWith(name + ".") && url.pathname === "/";
  const gamePath = url.pathname === "/" + name;
  if (
    (!gameHost && !gamePath) ||
    url.origin === new URL(deps.siteOrigin).origin ||
    !(url.protocol === "https:" || (local && url.protocol === "http:")) ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    return null;
  return url;
}

export async function startPlay(
  deps: PlaySettings & { repository: PlayRepository; clock: Clock },
  input: {
    slug: string;
    viewer: PlayViewer | null;
    clientAddress: string;
    /** The version they picked, beside the one for everyone. */ version?: string | null;
  },
) {
  const { repository, clock } = deps;
  const found = await repository.gameBySlug(input.slug, input.version);
  if (!found) return { refused: "missing" } as const;
  const decision = mayPlay(found, input.viewer, new Date(clock.epochMs()));
  if ("refused" in decision) return decision;
  const { game, basis, pullId, userId } = decision;
  const limit = await deps.rateLimiter.hit(`api:play-start:${placeOf(input.clientAddress)}`, PLAY_STARTS_PER_ADDRESS);
  if (!limit.allowed) return { refused: "busy" } as const;

  const url = gameAddress(deps, game.publicId);
  if (!url) return { refused: "unavailable" } as const;

  const owner = { userId, gameId: game.id, pullId };
  const now = clock.epochMs();
  const {
    id: passId,
    pass,
    threads,
  } = await passFor(repository, owner, game.publicId, game.connectHosts, deps.passSecret, now);
  const token = randomBytes(32).toString("base64url");
  const id = randomUUID();
  await repository.addSession({
    ...owner,
    id,
    passId,
    basis,
    tokenHash: sha256(token).toString("hex"),
    startedAt: new Date(now),
  });
  url.pathname = url.pathname.replace(/\/$/, "") + `/${pass}/`;
  return { game: found.preview, frameUrl: url.href, session: { id, token }, basis, threads };
}

export interface SessionProof {
  sessionId: string;
  token: string;
}

/**
 * Whose play a page speaks for, once its token is proven. The game, the person and why they may play come from the row kept
 * when the play began, never from what the page sent.
 */
export async function provenSession(repository: PlayRepository, clock: Clock, { sessionId, token }: SessionProof) {
  const session = await repository.session(sessionId);
  if (!session) return "unknown";
  const expected = Buffer.from(session.tokenHash, "hex");
  if (expected.length !== 32 || !timingSafeEqual(sha256(token), expected)) return "unknown";
  if (clock.epochMs() > session.startedAt.getTime() + PLAY_SESSION_LIFE_MS) return "over";
  const { gameId, userId, basis } = session;
  return { gameId, userId, basis };
}

export type BeatResult = "recorded" | "follow" | "too_soon" | "over" | "unknown";

export async function recordBeat(
  repository: PlayRepository,
  clock: Clock,
  input: SessionProof & { attentive: boolean },
): Promise<BeatResult> {
  const session = await provenSession(repository, clock, input);
  if (typeof session === "string") return session;
  return repository.appendBeat(
    {
      sessionId: input.sessionId,
      receivedAt: new Date(clock.epochMs()),
      attentive: input.attentive,
    },
    BEAT_TOO_SOON_MS,
  );
}
