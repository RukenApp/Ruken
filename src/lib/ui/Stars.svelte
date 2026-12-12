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
      <button type="button" role="radio" aria-checked={value === n} aria-label={words.stars.pick(n)} class:on={n <= value} onclick={() => (value = n)}>
        <Icon name="star" filled={n <= value} />
      </button>
    {/each}
  </div>
{:else}
  <span class="stars" role="img" aria-label={words.stars.label(value)} data-state={String(value)}>
    {#each [1, 2, 3, 4, 5] as n (n)}<span class:on={n <= Math.round(value)}><Icon name="star" size="small" filled={n <= Math.round(value)} /></span>{/each}
  </span>
{/if}

<style>
  .stars { display: inline-flex; gap: var(--space-1); color: var(--sage); }
  .on { color: var(--pay-light); }
  button { display: grid; place-items: center; width: var(--target-small); height: var(--target-small); border: 0; border-radius: var(--radius-field); background: none; color: inherit; cursor: pointer; }
  button.on { color: var(--pay-light); }
</style>
