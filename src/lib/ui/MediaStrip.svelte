<!-- Game Pass media carousel. Keep every thumbnail reachable at every width. -->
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
    shown = items.length,
    onpick,
    still,
    onmore,
  }: {
    items: Item[];
    picked?: number;
    shown?: number;
    onpick?: (index: number) => void;
    still: Snippet<[Item, number]>;
    onmore?: () => void;
  } = $props();
  const rest = $derived(Math.max(0, items.length - shown));
  let strip: HTMLDivElement;
  let width = $state(0),
    overflow = $state(false),
    atEnd = $state(false);
  function measure() {
    overflow = strip.scrollWidth > width + 1;
    atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
  }
  $effect(() => {
    if (width && shown) measure();
  });
</script>

<div class="row" bind:clientWidth={width}>
  <div class="strip" data-pad-row="" bind:this={strip} onscroll={measure} data-state={rest > 0 ? "more" : "all"}>
    {#each items.slice(0, shown) as item, i (i)}
      <ClipThumb
        kind={item.kind}
        length={item.length}
        label={item.label}
        on={i === picked}
        onclick={() => {
          picked = i;
          onpick?.(i);
        }}
      >
        {#snippet picture()}{@render still(item, i)}{/snippet}
      </ClipThumb>
    {/each}
    {#if rest > 0}<span class="more">
        <IconButton icon="next" label={words.strip.more(rest)} onclick={onmore} />
      </span>{/if}
  </div>
  {#if overflow}
    <IconButton
      icon={atEnd ? "back" : "next"}
      size="small"
      label={atEnd ? words.viewer.back : words.viewer.next}
      onclick={() => strip.scrollBy({ left: (atEnd ? -1 : 1) * strip.clientWidth })}
    />
  {/if}
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .strip {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    overflow-x: auto;
    scroll-snap-type: x proximity;
    padding: var(--space-2);
  }
  .strip :global(.thumb) {
    flex: 0 0 max(calc(20% - var(--space-2)), calc(2 * var(--target)));
    scroll-snap-align: center;
  }
  .more {
    flex: none;
  }
</style>
