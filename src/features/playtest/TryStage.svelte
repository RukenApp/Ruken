<!-- The bar while someone tries a game (studio.html#preview). It has a row of its own under the game, so it never covers it. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  let { children }: { children: Snippet } = $props();
  const w = pickTryWords(getWords().locale);
</script>

<div class="try">
  <div class="stage">{@render children()}</div>
  <p data-try-bar>{w.bar}</p>
</div>

<style>
  .try {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    background: var(--felt-deep);
  }
  /* The player is fixed to the screen. Layout containment makes this row the screen it is fixed to. */
  .stage {
    position: relative;
    contain: layout;
    min-height: 0;
  }
  p {
    margin: 0;
    padding: var(--space-2) var(--space-4) calc(var(--space-2) + env(safe-area-inset-bottom));
    background: var(--felt-raised);
    color: var(--chalk);
    text-align: center;
    overflow-wrap: anywhere;
    font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text);
  }
</style>
