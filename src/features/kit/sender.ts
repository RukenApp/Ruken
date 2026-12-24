import { SIGNALS_MAX, TIMES_MAX } from "./limits.ts";
import { retryIn } from "./reporter.ts";

/** How long a page gathers what a game says before it sends it. */
export const GATHER_MS = 10_000;

/** Calls when the page may be about to go, until the signal ends it. */
const leaving = (go: () => void, signal: AbortSignal) =>
  document.addEventListener("visibilitychange", () => { if (document.hidden) go(); }, { signal });

/**
 * Sends a play's stats and events in one report every ten seconds, and at once when the page is hidden. A stat goes as its lowest
 * and its highest value, because only the server knows which is better, so sending those again changes nothing. An event counts
 * each time it arrives: it is sent again only after a 429, which counted nothing. The reporter loads this with the first of them.
 */
export function createSender(play: { session: string; token: string },
  { send, wait }: { send: (body: object) => Promise<Response | null>; wait: (ms: number) => Promise<void> }, leave = leaving) {
  let stats = new Map<string, [low: number, high: number]>(), events = new Map<string, number>();
  let running = false, over = false, failures = 0, next = GATHER_MS;
  const waiting = () => !over && stats.size + events.size > 0;
  const hasRoom = (kept: Map<string, unknown>, code: string) => kept.has(code) || kept.size < SIGNALS_MAX;

  function value(code: string, low: number, high = low) {
    const [least, most] = stats.get(code) ?? [low, high];
    if (hasRoom(stats, code)) stats.set(code, [Math.min(least, low), Math.max(most, high)]);
  }
  function happened(code: string, times = 1) {
    if (hasRoom(events, code)) events.set(code, Math.min(TIMES_MAX, (events.get(code) ?? 0) + times));
  }

  async function flush() {
    // What is said with no connection waits for it, so no event is lost to a request that can't leave.
    if (!waiting() || navigator.onLine === false) return;
    const sent = { stats, events };
    stats = new Map();
    events = new Map();
    const answer = await send({ ...play, kind: "signals", stats: Object.fromEntries(sent.stats), events: Object.fromEntries(sent.events) });
    const again = retryIn(answer, failures);
    next = again || GATHER_MS;
    if (!again) {
      failures = 0;
      // This play is over, or somebody else signed in.
      over ||= !answer?.ok;
      return;
    }
    failures++;
    // What waited longest keeps its place.
    const newer = stats;
    stats = sent.stats;
    newer.forEach(([low, high], code) => value(code, low, high));
    if (answer?.status === 429) {
      const since = events;
      events = sent.events;
      since.forEach((times, code) => happened(code, times));
    }
    void run();
  }
  async function run() {
    if (running) return;
    running = true;
    const gone = new AbortController();
    leave(() => void flush(), gone.signal);
    while (waiting()) {
      await wait(next);
      await flush();
    }
    gone.abort();
    running = false;
  }

  return (code: string, stat?: number) => {
    if (over) return;
    if (stat === undefined) happened(code);
    else value(code, stat);
    void run();
  };
}
