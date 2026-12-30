// How a maker's clips do in the feed: shown, played for 3 seconds, and Play tapped. Each once for a clip while the page is open, however
// often somebody swipes back to it. Only the clip's own address and those three facts leave the page.

type Fact = "shown" | "watched" | "played";
export const WATCHED_MS = 3000;
/** The most the server takes at once, and the longest anything waits. */
const FULL = 10,
  WAIT_MS = 10_000;
/** A gap between two of a video's ticks is time it played only when it is short: a tab that slept in between watched nothing. */
const TICK_MS = 1000;
const CLIP = /\/media\/clips\/([a-z2-7]{10})\/mp4\/((?:upright|wide)-[0-9a-f]{16})\//;

/** `public id/shape-hash` of the video on screen. Null for a creator's clip, which isn't the maker's. */
export function clipOf(address: string): string | null {
  const [, game, name] = CLIP.exec(address) ?? [];
  return game && name ? game + "/" + name : null;
}

export function clipTally(send: (clips: ({ clip: string } & Partial<Record<Fact, true>>)[]) => void) {
  const said = new Set<string>(),
    waiting = new Map<string, Partial<Record<Fact, true>>>();
  let playing: { clip: string; at: number; ms: number } | undefined;
  function flush() {
    if (!waiting.size) return;
    const clips = [...waiting].map(([clip, facts]) => ({ clip, ...facts }));
    waiting.clear();
    send(clips);
  }
  function say(clip: string, fact: Fact) {
    if (said.has(clip + fact)) return;
    said.add(clip + fact);
    waiting.set(clip, { ...waiting.get(clip), [fact]: true });
    if (waiting.size === FULL) flush();
  }
  return {
    flush,
    tick(clip: string, now: number) {
      if (playing?.clip !== clip) playing = { clip, at: now, ms: 0 };
      if (now - playing.at <= TICK_MS) playing.ms += now - playing.at;
      playing.at = now;
      say(clip, "shown");
      if (playing.ms >= WATCHED_MS) say(clip, "watched");
    },
    /** The page is about to go, so this one doesn't wait. */
    tapped(clip: string) {
      say(clip, "played");
      flush();
    },
  };
}

const tally = clipTally(clips => {
  // A count that is lost is only a count.
  void fetch("/api/feed/clips", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clips }),
  }).catch(() => {});
});

let counting = false;
/** Counts from now on, for as long as the page is open. A second feed changes nothing. */
export function countClips() {
  if (counting) return;
  counting = true;
  const current = "[data-feed] [data-current=true]";
  // A video's own events don't bubble, and can still be heard on the way down.
  document.addEventListener(
    "timeupdate",
    ({ target }) => {
      if (!(target instanceof HTMLVideoElement) || target.paused || !target.closest(current)) return;
      const clip = clipOf(target.poster);
      if (clip) tally.tick(clip, performance.now());
    },
    true,
  );
  addEventListener("ruken:play", () => {
    const clip = clipOf(document.querySelector<HTMLVideoElement>(current + " video")?.poster ?? "");
    if (clip) tally.tapped(clip);
  });
  addEventListener("pagehide", tally.flush);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) tally.flush();
  });
  setInterval(tally.flush, WAIT_MS);
}
