<!-- The row of thumbs under a game's big clip, with "more" when they don't all fit (components.md section 7). Picking
     one shows it in the big frame; "more" opens the MediaViewer. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import ClipThumb from "./ClipThumb.svelte";
  import IconButton from "./IconButton.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  type Item = { kind: "video" | "picture"; length?: string; label: string };
  let {
    items,
    picked = $bindable(0),
    shown = 5,
    still,
    onmore,
  }: { items: Item[]; picked?: number; shown?: number; still: Snippet<[Item, number]>; onmore?: () => void } = $props();
  const rest = $derived(Math.max(0, items.length - shown));
</script>

<div class="strip" data-state={rest > 0 ? "more" : "all"}>
  {#each items.slice(0, shown) as item, i (i)}
    <ClipThumb kind={item.kind} length={item.length} label={item.label} on={i === picked} onclick={() => (picked = i)}>
      {#snippet picture()}{@render still(item, i)}{/snippet}
    </ClipThumb>
  {/each}
  {#if rest > 0}<span class="more"><IconButton icon="next" label={words.strip.more(rest)} onclick={onmore} /></span>{/if}
</div>

<style>
  .strip { position: relative; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-2); }
  .more { position: absolute; top: 50%; right: var(--space-1); transform: translateY(-50%); }
  @media (max-width: 40rem) { .strip { grid-template-columns: repeat(4, minmax(0, 1fr)); } .strip > :global(:nth-child(5)) { display: none; } }
</style>
