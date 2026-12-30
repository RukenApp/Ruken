<!-- People who may want to hurt themselves, over all that Held holds (staff.html #holdp), and what to do. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import CareCard from "./CareCard.svelte";
  import type { CareQueue, OnPostAsk } from "./rooms/held.browser.ts";

  let {
    care,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    care: CareQueue;
    now: number;
    owner: boolean;
    locks: boolean;
    /** What the first card shows. */ sample?: ComponentProps<typeof CareCard>["sample"];
    onask: OnPostAsk;
  } = $props();
  const {
    held: { care: w, flags },
  } = pickStaffWords(getWords().locale);
</script>

<section aria-label={w.title}>
  <h2>{w.title}</h2>
  <p>{w.line}</p>
  <div>
    {#each care.cards as card, i (card.id)}<CareCard
        {card}
        {now}
        {owner}
        {locks}
        {onask}
        sample={i ? undefined : sample}
      />{/each}
  </div>
  {#if care.more}<p>{flags.more}</p>{/if}
  <Tile title={w.steps}>
    <ol>
      {#each care.steps as step, i (i)}<li><span>{step}</span></li>{/each}
    </ol>
  </Tile>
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
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr));
  }
  ol {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
    counter-reset: step;
    overflow-wrap: anywhere;
  }
  li {
    display: flex;
    gap: var(--space-3);
    counter-increment: step;
  }
  li::before {
    content: counter(step);
    flex: none;
    min-width: var(--space-4);
    color: var(--sage);
    font-weight: var(--weight-strong);
  }
  span {
    min-width: 0;
  }
</style>
