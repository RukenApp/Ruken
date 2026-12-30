import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { GameNote } from "../play/play.browser.ts";
import { SIGNALS_MAX, TIMES_MAX } from "./limits.ts";
import type { Earned } from "./ports.ts";

/** A game that names more achievements than this in one play isn't reporting any, and gets no more requests. */
export const MOST_CODES = 200;
const LONGEST_WAIT_MS = 60_000;
/** What sends the stats and events is asked for this many times. After that this play sends none. */
export const LOAD_TRIES = 5;

const post = (body: object): Promise<Response | null> =>
  fetch("/api/play/report", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(WAIT_BUDGET_MS),
  }).catch(() => null);

/** Waits this long, or until the connection is back. */
const pause = (ms: number) =>
  new Promise<void>(resolve => {
    const go = () => {
      clearTimeout(timer);
      window.removeEventListener("online", go);
      resolve();
    };
    const timer = setTimeout(go, ms);
    window.addEventListener("online", go);
  });

/** How long the server asks to be left alone, which is no failure of this page's own. */
export const askedFor = (answer: Response | null) => Number(answer?.headers.get("retry-after")) * 1000;
/** How long until the same is sent again, or 0 when the answer settles it. */
export const retryIn = (answer: Response | null, failures: number) =>
  answer && answer.status !== 429 && answer.status < 500
    ? 0
    : askedFor(answer) || Math.min(LONGEST_WAIT_MS, 2000 * 2 ** failures);

/** What a play said and hasn't sent yet, in as much room as one report has: each stat's lowest and highest value, and how often each event happened. */
function createKept() {
  let stats = new Map<string, [low: number, high: number]>(),
    events = new Map<string, number>();
  const hasRoom = (kept: Map<string, unknown>, code: string) => kept.has(code) || kept.size < SIGNALS_MAX;
  return {
    value(code: string, low: number, high = low) {
      const [least, most] = stats.get(code) ?? [low, high];
      if (hasRoom(stats, code)) stats.set(code, [Math.min(least, low), Math.max(most, high)]);
    },
    happened(code: string, times = 1) {
      if (hasRoom(events, code)) events.set(code, Math.min(TIMES_MAX, (events.get(code) ?? 0) + times));
    },
    any: () => stats.size + events.size > 0,
    /** All of it, which is then no longer kept. */
    take() {
      const all = { stats, events };
      stats = new Map();
      events = new Map();
      return all;
    },
  };
}
export type Kept = ReturnType<typeof createKept>;

/**
 * Sends each achievement a play reports, once and one at a time, so a game that says a thing on every frame makes one
 * request. What can't be sent is kept and sent again. The server keeps an achievement once, so sending again is safe when an
 * answer was lost. It goes on after the play screen has closed, for as long as something waits.
 * `takes` says which of the rest this play sends. They are kept here, and what sends them comes with the first one.
 * `saysYes` is asked before each report: a person can say no to events in another tab while they play.
 */
export function createReporter(
  { id: session, token }: { id: string; token: string },
  tell: (note: GameNote) => void,
  takes: { stats: boolean; events: boolean; saysYes?: () => boolean } = { stats: false, events: false },
  {
    send,
    wait,
    load = () => import("./sender.ts"),
  }: { send: typeof post; wait: typeof pause; load?: () => Promise<typeof import("./sender.ts")> } = {
    send: post,
    wait: pause,
  },
) {
  const heard = new Set<string>();
  const unsent: string[] = [];
  let sending = false,
    over = false;
  const kept = createKept();
  /** Sends what is kept. Until what does that is here, it asks for it once. */
  let go = () => {
    go = () => {};
    void fetchSender();
  };
  let closed = false;
  async function fetchSender() {
    for (let failures = 0; failures < LOAD_TRIES; failures++) {
      if (failures) await wait(retryIn(null, failures - 1));
      if (failures && closed) return;
      const file = await load().catch(() => null);
      if (!file) continue;
      go = file.createSender({ session, token }, kept, { send, wait, saysYes: takes.saysYes ?? (() => takes.events) });
      return go();
    }
  }

  async function drain() {
    if (sending) return;
    sending = true;
    let failures = 0;
    while (unsent.length) {
      const answer = await send({ session, token, kind: "achievement", code: unsent[0] });
      const again = retryIn(answer, failures);
      if (again || !answer) {
        if (!askedFor(answer)) failures++;
        await wait(again);
        continue;
      }
      failures = 0;
      unsent.shift();
      if (answer.status === 200) {
        const earned = (await answer.json().catch(() => null)) as Earned | null;
        if (earned) tell({ kind: "achievement", ...earned });
      } else if (!answer.ok) {
        // This play is over, or somebody else signed in: nothing it says can count any more.
        over = true;
        unsent.length = 0;
      }
    }
    sending = false;
  }

  return {
    earn(code: string) {
      if (over || heard.has(code) || heard.size >= MOST_CODES) return;
      heard.add(code);
      unsent.push(code);
      void drain();
    },
    say(code: string, stat?: number) {
      if (!(stat === undefined ? takes.events : takes.stats)) return;
      if (stat === undefined) kept.happened(code);
      else kept.value(code, stat);
      go();
    },
    /** The game has closed. What sends the rest isn't asked for again. */
    close() {
      closed = true;
    },
  };
}
