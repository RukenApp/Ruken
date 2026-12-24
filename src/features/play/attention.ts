import { BEAT_EVERY_MS } from "../../lib/play-beat.ts";

// Whether a person is playing, as the page can tell (spec 4.2): the tab is showing, the game's box is on screen and the
// game has the focus. The page looks once a second; a stretch counts as attentive only when every look was. Pure,
// with no browser in it, so the rule is tested without one.

/** What one look at the page saw. */
export interface Look {
  paused?: boolean;
  tabShowing: boolean;
  frameOnScreen: boolean;
  frameFocused: boolean;
}

export function createAttention(): { look(now: Look): void; report(): boolean; taken(): void } {
  let looks = 0;
  let broken = false;
  return {
    look(now) {
      looks += 1;
      if (now.paused || !now.tabShowing || !now.frameOnScreen || !now.frameFocused) broken = true;
    },
    /** Whether every look since the last taken beat was attentive; false when there was no look at all. */
    report: () => looks > 0 && !broken,
    /** The server took the beat, so a new stretch starts. A beat that was lost is still spoken for by the next. */
    taken() {
      looks = 0;
      broken = false;
    },
  };
}

/** Only a committed beat redirects. A failure at the next address says nothing about the play session. */
export function beatResult(response: Pick<Response, "redirected" | "status"> | null) {
  return {
    stopped: !response?.redirected && (response?.status === 404 || response?.status === 410),
    taken: !!response && (response.redirected || response.status === 204),
  };
}

// The screen samples once a second and on visibility/pause changes. Keep sampling
// during a send so a pause while the request is in flight belongs to the next beat.
export function createBeatReporter(startedMs: number, send: (attentive: boolean) => Promise<boolean>) {
  let stretch = createAttention();
  let next = startedMs + BEAT_EVERY_MS;
  let sending = false;
  return async (nowMs: number, look: Look) => {
    stretch.look(look);
    if (sending || nowMs < next) return;
    next = nowMs + BEAT_EVERY_MS;
    sending = true;
    const attentive = stretch.report();
    stretch = createAttention();
    let taken = false;
    try {
      taken = await send(attentive);
    } finally {
      if (!taken && !attentive) stretch.look({ ...look, paused: true });
      sending = false;
    }
  };
}
