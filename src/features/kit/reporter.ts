import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { GameNote } from "../play/play.browser.ts";
import type { Earned } from "./ports.ts";

/** A game that names more achievements than this in one play isn't reporting any, and gets no more requests. */
export const MOST_CODES = 200;
const LONGEST_WAIT_MS = 60_000;
type Say = ReturnType<typeof import("./sender.ts").createSender>;

const post = (body: object): Promise<Response | null> => fetch("/api/play/report", {
  method: "POST", keepalive: true, headers: { "content-type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(WAIT_BUDGET_MS),
}).catch(() => null);

/** Waits this long, or until the connection is back. */
const pause = (ms: number) => new Promise<void>(resolve => {
  const go = () => { clearTimeout(timer); window.removeEventListener("online", go); resolve(); };
  const timer = setTimeout(go, ms);
  window.addEventListener("online", go);
});

/** How long until the same is sent again, or 0 when the answer settles it. */
export const retryIn = (answer: Response | null, failures: number) => answer && answer.status !== 429 && answer.status < 500 ? 0
  : Number(answer?.headers.get("retry-after")) * 1000 || Math.min(LONGEST_WAIT_MS, 2000 * 2 ** failures);

/**
 * Sends each achievement a play reports, once and one at a time, so a game that says a thing on every frame makes one
 * request. What can't be sent is kept and sent again. The server keeps an achievement once, so sending again is safe when an
 * answer was lost. It goes on after the play screen has closed, for as long as something waits.
 * `takes` says which of the rest this play sends. What sends them comes with the first one.
 */
export function createReporter({ id: session, token }: { id: string; token: string }, tell: (note: GameNote) => void,
  takes: { stats: boolean; events: boolean } = { stats: false, events: false }, { send, wait } = { send: post, wait: pause }) {
  const heard = new Set<string>();
  const unsent: string[] = [];
  let sending = false, over = false;
  let sender: Promise<Say> | undefined;
  // One that didn't come is asked for again, and what the game said meanwhile waits for it.
  const load = (): Promise<Say> =>
    import("./sender.ts").then(({ createSender }) => createSender({ session, token }, { send, wait }), () => wait(2000).then(load));

  async function drain() {
    if (sending) return;
    sending = true;
    let failures = 0;
    while (unsent.length) {
      const answer = await send({ session, token, kind: "achievement", code: unsent[0] });
      const again = retryIn(answer, failures);
      if (again || !answer) {
        failures++;
        await wait(again);
        continue;
      }
      failures = 0;
      unsent.shift();
      if (answer.status === 200) {
        const earned = await answer.json().catch(() => null) as Earned | null;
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
      if (stat === undefined ? takes.events : takes.stats) void (sender ??= load()).then(say => say(code, stat));
    },
  };
}
