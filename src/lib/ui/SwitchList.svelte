<!-- The switches of a settings card, each in a box of its own (profile.html .tgl). `pairs` puts them two by two on a
     sideways phone, where four in a column would run off the card. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { pairs = false, children }: { pairs?: boolean; children: Snippet } = $props();
</script>

<div class="switches" class:pairs>{@render children()}</div>

<style>
  .switches {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
  }
  .switches :global(.rk-switch) {
    display: grid;
  }
  .switches :global(.rk-switch button) {
    flex-wrap: nowrap;
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-box);
    background: var(--felt-raised);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .pairs {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .switches :global(.rk-switch button) {
      min-height: var(--target);
      padding: var(--space-1) var(--space-3);
    }
  }
</style>
