<!-- What stands under words that our AI translated, and the press that shows the original. Reference: the note under a translated post on X. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  let {
    original = $bindable(false),
    of,
  }: {
    original?: boolean;
    /** The id of the heading of what it is under, for a screen reader on a page with many. */
    of?: string;
  } = $props();
  const w = pickGamePageWords(getWords().locale).translated;
</script>

<div class="translated" data-state={original ? "original" : "translated"}>
  <small>{w.from}</small>
  <Button variant="plain" aria-describedby={of} onclick={() => (original = !original)}>
    {original ? w.again : w.original}
  </Button>
</div>

<style>
  .translated {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-2);
  }
  /* Quieter than the words above it, and as big to press as any other. */
  .translated :global(.button) {
    padding-inline: var(--space-2);
    font-size: var(--text-sm);
    text-decoration: underline;
    text-underline-offset: var(--space-1);
  }
  small {
    color: var(--pg-soft);
  }
</style>
