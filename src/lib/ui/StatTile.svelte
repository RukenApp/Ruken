<!-- A number on a page (components.md section 6): a small label, a big number, a line under it. Game page, Studio
     numbers and money, staff Money and Numbers. -->
<script lang="ts">
  import Stars from "./Stars.svelte";

  let { label, value, line, stars }: { label: string; value: string; line?: string; stars?: number } = $props();
</script>

<div class="stat" data-state="rest">
  <small>{label}</small>
  <b>{value}{#if stars !== undefined}<span class="stars"><Stars value={stars} /></span>{/if}</b>
  {#if line}<span>{line}</span>{/if}
</div>

<style>
  .stat { display: grid; gap: var(--space-1); align-content: start; min-width: 0; padding: var(--space-3) var(--space-4); border-radius: var(--radius-field); background: var(--felt); }
  small { color: var(--sage); font: var(--weight-text) var(--text-xs) / 1.2 var(--font-text); }
  b { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-2); font: var(--weight-text) var(--title-md) / 1 var(--pg-font); }
  span { color: var(--sage); font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text); text-wrap: balance; }
  .stars { display: inline-flex; }
  @media (max-width: 30rem) { b { font-size: var(--title-sm); } .stars { display: none; } }
</style>
