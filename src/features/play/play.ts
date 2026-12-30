import { systemClock, type Clock } from "../../lib/clock.ts";
import type { PlayViewer } from "./may-play.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { playLimiter, playRepository } from "./repository.ts";
import { passFor } from "./passes.ts";
import {
  gameAddress,
  provenSession as proven,
  recordBeat,
  startPlay,
  type PlaySettings,
  type SessionProof,
} from "./sessions.ts";

export { deviceOf, mayPlay, playBasis, type PlayBasis, type PlayGame, type PlayViewer } from "./may-play.ts";
export { type PlaySettings, type BeatResult } from "./sessions.ts";
export { GAME_FRAME_ALLOW, GAME_FRAME_SANDBOX } from "./frame.ts";
export { playedBy, playedSecondsOf } from "./played.ts";
export {
  forgetPulse,
  makersPulse,
  playingNow,
  pressedPulse,
  pulseCard,
  pulseOpen,
  setPlayingNow,
} from "./playing-now.ts";
export { playRepository } from "./repository.ts";
export { countedMs, LONGEST_COUNTED_GAP_MS, PLAY_SESSION_LIFE_MS } from "./time.ts";

export function playOf(settings: PlaySettings) {
  const deps = { ...settings, repository: playRepository(), clock: systemClock };
  return { startPlay: (input: Parameters<typeof startPlay>[1]) => startPlay(deps, input) };
}

// Neither endpoint needs the signing secret.
export function takeBeat(
  input: Parameters<typeof recordBeat>[2],
  follow?: Parameters<typeof playRepository>[1],
  clock = systemClock,
) {
  return recordBeat(playRepository(undefined, follow), clock, input);
}

/** The token check of a beat, for anything else a page sends about its play. */
export function provenSession(input: SessionProof, clock: Clock = systemClock) {
  return proven(playRepository(), clock, input);
}

export function playerFor({ play }: AppRoot) {
  return playOf({
    ...play,
    rateLimiter: playLimiter(),
    address: name => play.gameAddressPattern.replace("{name}", name),
  });
}

export function reportLoadFailure(viewer: Pick<PlayViewer, "userId" | "ageBand">, gameId: string) {
  return playRepository().reportBroken(viewer, gameId, new Date(systemClock.epochMs()));
}

/** Staff get a pass for the waiting pull, without starting a counted play session. `rows` can be in the caller's transaction.
 * With `runs` false their browser can't run an Unreal game. They get no address for one then, so it never counts as played. */
export async function reviewLook(
  play: AppRoot["play"],
  userId: string,
  game: { id: string; publicId: string },
  pull: { id: string; connectHosts: string[] },
  now: number,
  rows = playRepository(),
  runs = true,
) {
  const url = gameAddress({ ...play, address: name => play.gameAddressPattern.replace("{name}", name) }, game.publicId);
  if (!url) return null;
  if (!runs && (await rows.usesThreads(pull.id))) return { url: null, threads: true };
  const owner = { userId, gameId: game.id, pullId: pull.id };
  const { pass, threads } = await passFor(rows, owner, game.publicId, pull.connectHosts, play.passSecret, now);
  url.pathname = url.pathname.replace(/\/$/, "") + `/${pass}/`;
  return { url: url.href, threads };
}
