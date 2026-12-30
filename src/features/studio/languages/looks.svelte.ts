import { untrack } from "svelte";
import { LOOKS as AWARD_LOOKS } from "../awards.ts";

/** How a state of a language shows: in `data-listing`, and as a pill. */
export const LOOKS = AWARD_LOOKS;

/** Our AI writes in the background, so a page that waits for it looks again every few seconds until it is done. */
const AGAIN_MS = 2_500;
export function whileTranslating(waits: () => boolean, refresh: () => (() => Promise<void>) | undefined) {
  $effect(() => {
    if (!waits()) return;
    const again = untrack(refresh),
      timer = again && setInterval(() => void again(), AGAIN_MS);
    return () => clearInterval(timer);
  });
}
