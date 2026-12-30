<!-- What our AI wants a person to look at, over the pictures and links in Held (staff.html #holdp). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import FlagCard from "./FlagCard.svelte";
  import FloodCard from "./FloodCard.svelte";
  import LabelCard from "./LabelCard.svelte";
  import type { Flagged, OnPostAsk } from "./rooms/held.browser.ts";

  let {
    flagged,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    flagged: Flagged;
    now: number;
    owner: boolean;
    locks: boolean;
    onask: OnPostAsk;
    /** What the first post, the first name or line and the first person show. */
    sample?: ComponentProps<typeof FlagCard>["sample"];
  } = $props();
  const {
    held: { flags: w },
  } = pickStaffWords(getWords().locale);
</script>

<section aria-label={w.title}>
  <h2>{w.title}</h2>
  {#if flagged.posts.length || flagged.labels.length}<p>{w.line}</p>{/if}
  <div>
    {#each flagged.posts as post, i (post.id)}<FlagCard
        {post}
        {now}
        {owner}
        {locks}
        {onask}
        sample={i ? undefined : sample}
      />{/each}
    {#each flagged.labels as label, i (label.id)}<LabelCard
        {label}
        {now}
        {owner}
        {locks}
        {onask}
        sample={i ? undefined : sample}
      />{/each}
    {#each flagged.floods as flood, i (flood.id)}<FloodCard
        {flood}
        {now}
        sample={i || !sample
          ? undefined
          : sample === "left" || sample === "down" || sample === "locked" || sample === "waits"
            ? "done"
            : sample}
      />{/each}
  </div>
  {#if flagged.more}<p>{w.more}</p>{/if}
</section>

<style>
  section {
    display: grid;
    gap: var(--space-4);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display);
  }
  section > p {
    margin: 0;
  }
  div {
    display: grid;
    align-items: start;
    gap: var(--space-4);
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
  }
</style>
