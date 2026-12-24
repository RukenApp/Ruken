<!-- How many are playing a game now, beside its name over a clip (feed-a-reels.html#fresh.playing). The feed loads it first, so it is
     one element: it does nothing by itself, and the number is in words, never only in the dot. -->
<script lang="ts">
  import { shortCount } from "../words/short.ts";
  import { getWords } from "./words.ts";
  let { people }: { people: number } = $props();
  const { feed, locale } = getWords();
</script>

<span role="img" aria-label={feed.playingNow(people.toLocaleString(locale))} data-pulse="shown">{feed.playing(shortCount(locale)(people))}</span>

<style>
  span { display: flex; flex: none; align-items: center; gap: 0.875rem; margin-left: 0.875rem; font: var(--weight-strong) var(--text-md)/1 var(--font-text); white-space: nowrap; }
  /* The dot, and round it a ring that stands still. */
  span::before { content: ""; width: 0.75rem; height: 0.75rem; border-radius: var(--radius-round); corner-shape: var(--corner-round); background: var(--playing); box-shadow: 0 0 0 var(--line) var(--playing-edge); outline: var(--line) solid color-mix(in srgb, var(--playing) 70%, transparent); outline-offset: var(--space-1); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    span { margin-left: 0.375rem; font-size: 0.95rem; }
    span::before { width: 0.625rem; height: 0.625rem; }
  }
</style>
