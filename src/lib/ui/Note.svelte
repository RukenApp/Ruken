<!-- A quiet note under a group of fields or a button (components.md section 5): why we ask, what happens next. The page
     passes the words. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  let { children }: { children: Snippet } = $props();
</script>

<p class="note" data-state="rest">{@render children()}</p>

<style>
  .note {
    margin: 0;
    overflow-wrap: anywhere;
    font: var(--weight-text) var(--text-xs) / var(--line-text) var(--font-text);
    color: var(--sage);
  }
  .note :global(a),
  .note :global(button) {
    color: var(--pay-light);
  }
</style>
