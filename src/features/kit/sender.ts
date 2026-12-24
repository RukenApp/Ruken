import { readConsent } from "../shell/consent.ts";
import { saidYesToEvents } from "./covered.ts";
import { retryIn, type Kept } from "./reporter.ts";

/** How long a page gathers what a game says before it sends it, and how long while it is hidden, because it may be gone soon. */
export const GATHER_MS = 10_000;
export const HIDDEN_MS = 1000;

/** What sending asks of the page it is on. */
const onPage = {
  hidden: () => document.hidden,
  /** Calls when the page is hidden, until the signal ends it. */
  leaving(go: () => void, signal: AbortSignal) {
    document.addEventListener("visibilitychange", () => { if (document.hidden) go(); }, { signal });
  },
  /** Whether events may still be sent. A person can say no in another tab while they play. */
  events: () => saidYesToEvents(readConsent(undefined, document.cookie)),
};

/**
 * Sends what a play kept in one report every ten seconds, and at once when the page is hidden. A stat goes as its lowest and its
 * highest value, because only the server knows which is better, so sending those again changes nothing. An event counts each time
 * it arrives: it is sent again only after a 429, which counted nothing. The answer is what starts it when there is something new.
 */
export function createSender(play: { session: string; token: string }, kept: Kept,
  { send, wait }: { send: (body: object) => Promise<Response | null>; wait: (ms: number) => Promise<void> }, page = onPage) {
  let running = false, over = false, failures = 0, again = 0;
  const waiting = () => !over && kept.any();

  async function flush() {
    // What is said with no connection waits for it, so no event is lost to a request that can't leave.
    if (!waiting() || navigator.onLine === false) return;
    const { stats, events } = kept.take();
    if (!page.events()) events.clear();
    if (!stats.size && !events.size) return;
    const answer = await send({ ...play, kind: "signals", stats: Object.fromEntries(stats), events: Object.fromEntries(events) });
    again = retryIn(answer, failures);
    if (!again) {
      failures = 0;
      // This play is over, or somebody else signed in.
      over ||= !answer?.ok;
      return;
    }
    failures++;
    // What waited longest keeps its place.
    const newer = kept.take();
    for (const [code, [low, high]] of [...stats, ...newer.stats]) kept.value(code, low, high);
    for (const [code, times] of [...answer?.status === 429 ? events : [], ...newer.events]) kept.happened(code, times);
    void run();
  }
  async function run() {
    if (running) return;
    running = true;
    const gone = new AbortController();
    let wake = () => {};
    // The wait ends with it, so what a game says once the page is hidden has a short wait of its own.
    page.leaving(() => { void flush(); wake(); }, gone.signal);
    while (waiting()) {
      const left = new Promise<void>(resolve => { wake = resolve; });
      await Promise.race([wait(again || (page.hidden() ? HIDDEN_MS : GATHER_MS)), left]);
      await flush();
    }
    gone.abort();
    running = false;
  }
  return () => void run();
}
