<!-- A price picked from a list (components.md section 5, studio `#x-price` and `.ctryp`): each price shows "You get
     about" under it, a line under the list says how that comes about, and "See each country's price" opens the prices
     around the world (the page shows them in a card, with `countries` listed here as rows). -->
<script lang="ts">
  import Hint from "./Hint.svelte";
  import { getWords } from "./words.ts";
  import { pickPickingWords } from "../words/picking/index.ts";

  const words = getWords();
  const w = pickPickingWords(words.locale);

  let {
    label,
    prices,
    picked = $bindable(),
    hint,
    countries,
    oncountries,
  }: {
    label: string;
    prices: { price: string; youGet: string }[];
    picked?: string;
    hint?: string;
    countries?: { country: string; price: string }[];
    oncountries?: () => void;
  } = $props();
</script>

<div class="prices-field" data-state={picked === undefined ? "none" : "picked"}>
  {#if countries}
    <ul class="rows">
      {#each countries as row (row.country)}<li><span>{row.country}</span><b>{row.price}</b></li>{/each}
    </ul>
  {:else}
    <div class="prices" role="group" aria-label={label}>
      {#each prices as one (one.price)}
        <button
          class="price"
          class:on={one.price === picked}
          type="button"
          aria-pressed={one.price === picked}
          onclick={() => (picked = one.price)}
        >
          {one.price}<small>{w.price.youGet(one.youGet)}</small>
        </button>
      {/each}
    </div>
    {#if hint}<Hint text={hint} />{/if}
    {#if oncountries}<button class="link" type="button" onclick={oncountries}>{w.price.countries}</button>{/if}
  {/if}
</div>

<style>
  .prices-field {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }
  .prices {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--price-width), 1fr));
    gap: var(--space-2);
  }
  .price {
    display: grid;
    gap: var(--space-1);
    justify-items: center;
    align-content: center;
    min-height: var(--target-big);
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
    cursor: pointer;
  }
  /* "14,99 $US" and "US$14.99" stay on one line, whatever their letters break between. */
  .price:not(:lang(en)) {
    padding-inline: var(--space-1);
    font-size: var(--text-md);
    white-space: nowrap;
  }
  .price:not(:lang(en)) small {
    white-space: normal;
  }
  .price small {
    color: var(--sage);
    font: var(--weight-text) var(--text-xs) / 1 var(--font-text);
  }
  .on {
    background: var(--felt-deep);
    box-shadow: inset 0 0 0 var(--ring-width) var(--pay-light);
  }
  .on small {
    color: var(--pay-light);
  }
  .link {
    justify-self: start;
    min-height: var(--target-small);
    padding: 0;
    border: 0;
    background: none;
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    text-decoration: underline;
    cursor: pointer;
  }
  .rows {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .rows li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: var(--target-small);
    align-items: center;
    border-bottom: var(--thin-line) solid var(--past);
    font: var(--weight-text) var(--text-md) / 1 var(--font-text);
  }
</style>
