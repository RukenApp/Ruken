// What a press may need later is fetched ahead, so the first press answers at once, with no connection too. It never
// takes the network from what the person came for: it waits until nothing on the page says it is loading, though not
// for ever, because a clip out of sight may stay unloaded.
import { realClock, type Clock } from "../machines/budget.ts";

const LOOK_MS = 1000;
const LOOKS = 10;

// While anything still waits its turn, the page says so (`html[data-ahead]`), so that what counts a first load
// (tests/support/first-load.ts) knows there is more to come.
let waiting = 0;
function waits(by: 1 | -1) {
  waiting += by;
  globalThis.document?.documentElement.toggleAttribute("data-ahead", waiting > 0);
}

const loading = () => document.querySelector('[data-state="loading"]') !== null;

/** Runs `fetch` once the page has what it is showing. Gives back a stop, for a component that goes first. */
export function ahead(fetch: () => void, clock: Clock = realClock, busy: () => boolean = loading): () => void {
  let looks = 0;
  let over = false;
  let timer = clock.setTimeout(look, LOOK_MS);
  waits(1);
  function end() {
    if (!over) waits(-1);
    over = true;
  }
  function look() {
    if (++looks < LOOKS && busy()) return void (timer = clock.setTimeout(look, LOOK_MS));
    fetch();
    end();
  }
  return () => {
    clock.clearTimeout(timer);
    end();
  };
}

const SIGNS = ["pointermove", "pointerdown", "keydown", "focusin", "scroll"] as const;

/** Runs `fetch` at the first sign that someone is using the page: pointed at, scrolled or gone through by key. */
export function atFirstSign(fetch: () => void, on: EventTarget = window): () => void {
  const stop = () => {
    for (const sign of SIGNS) on.removeEventListener(sign, run, true);
  };
  function run() {
    stop();
    fetch();
  }
  for (const sign of SIGNS) on.addEventListener(sign, run, { capture: true, passive: true });
  return stop;
}
