import { systemClock } from "../../lib/clock.ts";
import type { PlayViewer } from "./may-play.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { playLimiter, playRepository } from "./repository.ts";
import { recordBeat, startPlay, type PlaySettings } from "./sessions.ts";

export { deviceOf, mayPlay, playBasis, type PlayBasis, type PlayGame, type PlayViewer } from "./may-play.ts";
export { type PlaySettings, type BeatResult } from "./sessions.ts";
export { GAME_FRAME_ALLOW, GAME_FRAME_SANDBOX } from "./frame.ts";
export { countedMs, LONGEST_COUNTED_GAP_MS, PLAY_SESSION_LIFE_MS } from "./time.ts";

export function playOf(settings: PlaySettings) {
  const deps = { ...settings, repository: playRepository(), clock: systemClock };
  return { startPlay: (input: Parameters<typeof startPlay>[1]) => startPlay(deps, input) };
}

// Neither endpoint needs the signing secret.
export function takeBeat(input: Parameters<typeof recordBeat>[2]) {
  return recordBeat(playRepository(), systemClock, input);
}

export function playerFor({ play }: AppRoot) {
  return playOf({ ...play, rateLimiter: playLimiter(), address: name => play.gameAddressPattern.replace("{name}", name) });
}

export function reportLoadFailure(viewer: Pick<PlayViewer, "userId" | "ageBand">, gameId: string) {
  return playRepository().reportBroken(viewer, gameId, new Date(systemClock.epochMs()));
}
