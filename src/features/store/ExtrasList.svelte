<!-- A game's extras on the paused card (spec slice 9, section 5): what it sells and what this person has. The card around it has
     the way back, Keep playing and the way to the whole store. Reference: Xbox Game Pass's add-ons. -->
<script lang="ts">
  import { onMount, tick } from "svelte";
  import { startLoad, type LoaderState } from "../../lib/machines/loader.ts";
  import Button from "../../lib/ui/Button.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import ExtraRow from "./ExtraRow.svelte";
  import type { StoreView } from "./rows.ts";

  let {
    store,
    read,
    onbuy,
  }: {
    /** What was read last, or what is handed over with nothing to read. */
    store?: StoreView;
    /** Reads it, on opening and on Try again. */
    read?: () => Promise<unknown>;
    onbuy: (code: string) => void;
  } = $props();
  const words = getWords(),
    all = pickStoreWords(words.locale),
    w = all.playing;
  let reading = $state<LoaderState>("loading");
  const now = $derived(!read ? (store ? "ready" : "loading") : reading === "ready" && !store ? "failed" : reading);
  let box = $state<HTMLElement>();
  let loader: ReturnType<typeof startLoad> | undefined;
  onMount(() => {
    if (!read) return;
    const again = read;
    loader = startLoad(async () => {
      await again();
      return "some";
    });
    loader.machine.subscribe(next => (reading = next));
    return () => loader?.stop();
  });
  // Try again goes once it is pressed, and so does Buy once the extra is theirs. Then the card around it takes the focus.
  $effect(() => {
    void [now, store];
    void tick().then(() => {
      if (document.activeElement === document.body) giveFocus(box?.closest("dialog"));
    });
  });
</script>

<div class="extras" data-extras={now} bind:this={box}>
  {#if now === "failed"}
    <div class="failed" role="alert"><b>{w.failed}</b><span>{w.failedLine}</span></div>
    <Button variant="quiet" onclick={() => loader?.retry()}>{w.retry}</Button>
  {:else if now === "ready" && store}
    {#if store.heading}<p>{store.heading}</p>{/if}
    <!-- The pass has its name beside its button here, so the button says only the price. -->
    {#if store.pass}<ExtraRow
        row={{ ...store.pass, action: store.pass.state === "buy" ? all.buy(store.pass.price) : store.pass.action }}
        page
        {onbuy}
      >
        {#if store.once}<p>{store.once}</p>{/if}
      </ExtraRow>{/if}
    {#each store.extras as row (row.id)}<ExtraRow {row} page {onbuy} />{/each}
  {:else}
    <span class="wait" role="status" aria-label={words.common.loading}></span><span class="wait"></span><span
      class="wait"
    ></span>
  {/if}
</div>

<style>
  .extras {
    display: grid;
    gap: var(--space-2);
    align-content: start;
    min-width: 0;
  }
  p {
    margin: 0;
    color: var(--sage);
  }
  .failed {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .failed b {
    font-weight: var(--weight-strong);
  }
  .wait {
    height: 5.25rem;
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    opacity: 0.7;
  }
  /* The store's own row, made small enough for the paused card. */
  .extras :global(.extra) {
    grid-template-columns: 4rem minmax(0, 1fr) fit-content(40%);
    align-items: center;
    padding: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .extras :global(.extra .art) {
    aspect-ratio: 1;
  }
  .extras :global(.extra .act) {
    grid-column: 3;
  }
  .extras :global(.extra .act .button.quiet) {
    background: var(--pay);
    color: var(--chalk);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .extras :global(.extra) {
      grid-template-columns: 4rem minmax(0, 1fr);
    }
    .extras :global(.extra .act) {
      grid-column: 2;
    }
  }
  /* A phone on its side has room for three beside each other, without their pictures. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .extras:not([data-extras="failed"]) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .extras > p {
      grid-column: 1 / -1;
    }
    .extras :global(.extra) {
      grid-template: 1fr auto / minmax(0, 1fr);
    }
    .extras :global(.extra .art) {
      display: none;
    }
    .extras :global(.extra .act) {
      grid-column: 1;
    }
  }
</style>
