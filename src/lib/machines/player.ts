import { define } from "./machine.ts";
import { WAIT_BUDGET_MS, realClock, type Clock } from "./budget.ts";

export const player = define("loading", {
  loading: { canplay: "ready", play: "playing", stall: "stalled", fail: "failed" },
  ready: { play: "playing", stall: "stalled", fail: "failed" },
  playing: { pause: "paused", end: "ended", stall: "stalled", reset: "ready" },
  paused: { play: "playing", reset: "ready", stall: "stalled" },
  ended: { again: "playing", reset: "ready" },
  stalled: { play: "playing", pause: "paused", fail: "failed", reset: "ready" },
  failed: { retry: "loading" },
});

export type PlayerState = keyof typeof player.table;
type Player = ReturnType<typeof player.create>;

/** Waiting during initial loading shares the original deadline. */
export function watchPlayer(machine: Player, clock: Clock = realClock) {
  let timer: unknown;
  function cancel() {
    if (timer !== undefined) clock.clearTimeout(timer);
    timer = undefined;
  }
  const unsubscribe = machine.subscribe(state => {
    if (state !== "loading" && state !== "stalled") cancel();
    else if (timer === undefined) timer = clock.setTimeout(() => machine.send("fail"), WAIT_BUDGET_MS);
  });
  return () => {
    unsubscribe();
    cancel();
  };
}

/** A browser may accept the first press but deny audible autoplay on the next element. */
export async function playClip(
  clip: Pick<HTMLVideoElement, "muted" | "play">,
  current: () => boolean,
  refused: () => void,
) {
  try {
    await clip.play();
  } catch (error) {
    if (!current()) return;
    if (clip.muted || !(error instanceof DOMException && error.name === "NotAllowedError")) throw error;
    clip.muted = true;
    refused();
    await clip.play();
  }
}
