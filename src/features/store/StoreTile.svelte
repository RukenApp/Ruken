<!-- The store on the game page: the season pass, up to three extras and the way to the rest. Reference: Xbox Game Pass's add-ons. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import ExtraRow from "./ExtraRow.svelte";
  import StoreFailed from "./StoreFailed.svelte";
  import type { StoreView } from "./rows.ts";

  let {
    store,
    retry,
    onall,
    onbuy,
  }: { store: StoreView; retry?: () => Promise<void>; onall?: () => void; onbuy?: (code: string) => void } = $props();
</script>

<div data-store="tile" data-state={store.state}>
  <Tile title={store.title} more={store.more} onmore={onall}>
    {#if store.state === "failed"}<StoreFailed {store} {retry} />
    {:else}
      {#if store.heading}<strong>{store.heading}</strong>{/if}
      <span>{store.line}</span>
      {#if store.pass}<ExtraRow row={store.pass} lead {onbuy} />{/if}
      {#if store.extras.length}
        <div class="extras" class:after={!!store.pass}>
          {#each store.extras as row (row.id)}<ExtraRow {row} {onbuy} />{/each}
        </div>
      {/if}
    {/if}
  </Tile>
</div>

<style>
  div {
    min-width: 0;
  }
  strong {
    font-weight: var(--weight-strong);
  }
  span {
    color: var(--pg-soft);
  }
  .extras {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4);
  }
  div :global(.says) {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  /* A phone shows the pass, and the rest is one tap away. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .extras {
      grid-template-columns: minmax(0, 1fr);
    }
    .after {
      display: none;
    }
  }
</style>
