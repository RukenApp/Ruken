<!-- Five stars, to read or to pick (components.md section 4). -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { value = $bindable(0), pick = false, label }: { value?: number; pick?: boolean; label?: string } = $props();
</script>

{#if pick}
  <div class="stars" role="radiogroup" aria-label={label} data-state={value === 0 ? "none" : String(value)}>
    {#each [1, 2, 3, 4, 5] as n (n)}
      <button
        type="button"
        role="radio"
        aria-checked={value === n}
        aria-label={words.stars.pick(n)}
        class:on={n <= value}
        onclick={() => (value = n)}
      >
        <Icon name="star" filled />
      </button>
    {/each}
  </div>
{:else}
  <span class="stars" role="img" aria-label={words.stars.label(value)} data-state={String(value)}>
    {#each [1, 2, 3, 4, 5] as n (n)}<span class:on={n <= Math.round(value)}>
        <Icon name="star" size="small" filled={n <= Math.round(value)} />
      </span>{/each}
  </span>
{/if}

<style>
  .stars {
    display: inline-flex;
    gap: var(--space-1);
    color: var(--sage);
  }
  .on {
    color: var(--pay-light);
  }
  [role="radiogroup"] {
    display: flex;
    gap: var(--space-2);
  }
  /* Solid stars in tiles, dim until picked (game.html #write .stars5). */
  button {
    display: grid;
    place-items: center;
    flex: 0 1 var(--star-tile);
    height: var(--star-tile);
    padding: 0;
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    color: var(--chalk);
    cursor: pointer;
  }
  button:not(.on) :global(.icon) {
    opacity: 0.42;
  }
  button.on {
    color: var(--pay-light);
  }
</style>
