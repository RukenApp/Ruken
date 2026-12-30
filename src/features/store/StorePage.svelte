<!-- A game's whole store: the season pass big at the top, then every extra. Reference: Xbox Game Pass's add-ons. -->
<script lang="ts">
  import ExtraRow from "./ExtraRow.svelte";
  import StoreFailed from "./StoreFailed.svelte";
  import type { StoreView } from "./rows.ts";

  let { store, retry, onbuy }: { store: StoreView; retry?: () => Promise<void>; onbuy?: (code: string) => void } =
    $props();
</script>

<div class="store" data-store="page" data-state={store.state}>
  <h1>{store.title}</h1>
  {#if store.state === "failed"}<section><StoreFailed {store} {retry} /></section>
  {:else if store.heading}<section>
      <strong>{store.heading}</strong>{#if store.line}<p>{store.line}</p>{/if}
    </section>{/if}
  {#if store.pass}
    <ExtraRow row={store.pass} lead page {onbuy}>
      {#if store.once}<p>{store.once}</p>{/if}
    </ExtraRow>
  {/if}
  {#if store.more}<h2>{store.more}</h2>{/if}
  {#if store.extras.length}
    <div class="list">
      {#each store.extras as row (row.id)}<ExtraRow {row} page {onbuy} />{/each}
    </div>
  {/if}
  {#if store.last}<p>{store.last}</p>{/if}
</div>

<style>
  .store,
  .list {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .list {
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  .list > :global(* + *) {
    padding-top: var(--space-4);
    border-top: var(--line) solid var(--wash);
  }
  h1,
  h2 {
    margin: 0;
    font: var(--pg-title-weight) var(--title-md) / var(--line-tight) var(--pg-font);
  }
  h2 {
    font-size: var(--title-sm);
  }
  section {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  strong {
    font-weight: var(--weight-strong);
  }
  p {
    margin: 0;
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
</style>
