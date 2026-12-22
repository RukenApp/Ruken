// What a press may need later is fetched ahead, so the first press answers at once, with no connection too. It never
// takes the network from what the person came for: it waits until nothing on the page says it is loading, though not
// for ever, because a clip out of sight may stay unloaded.
import { realClock, type Clock } from "../machines/budget.ts";

const LOOK_MS = 1000;
const LOOKS = 10;

const loading = () => document.querySelector('[data-state="loading"]') !== null;

/** Runs `fetch` once the page has what it is showing. Gives back a stop, for a component that goes first. */
export function ahead(fetch: () => void, clock: Clock = realClock, busy: () => boolean = loading): () => void {
  let looks = 0;
  let timer = clock.setTimeout(look, LOOK_MS);
  function look() {
    if (++looks < LOOKS && busy()) timer = clock.setTimeout(look, LOOK_MS);
    else fetch();
  }
  return () => clock.clearTimeout(timer);
}
