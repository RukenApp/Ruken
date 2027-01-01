// What a page needs that our AI puts in its reader's language: the note under the words, the original, and the ask for what is missing.
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

export { asAsked } from "./originals.svelte.ts";
export { default as note } from "./TranslatedNote.svelte";

/** When each page was last asked for in each language. The server has each asked for once in two minutes too. */
const asked = new Map<string, number>();
const AGAIN_MS = 120_000;

/** Asks for what isn't in `language` yet, and calls `again` when there is more to read. */
export function ask(slug: string, language: string | null, again: () => unknown) {
  const key = slug + " " + language,
    now = performance.now();
  if (!language || now - (asked.get(key) ?? -AGAIN_MS) < AGAIN_MS) return;
  asked.set(key, now);
  // Nobody waits for it, and it goes on when they leave: what comes of it is kept for whoever reads the page next.
  void fetch(`/api/games/${slug}/translation`, { method: "POST", keepalive: true })
    .then(({ status }) => {
      if (status === 200) return again();
      // Somebody else asked a moment ago, so theirs is read once it is there. It takes up to 22 seconds.
      if (status === 202) for (const wait of [1, 2.5]) setTimeout(again, wait * WAIT_BUDGET_MS);
    })
    .catch(() => {});
}
