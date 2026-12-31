<!-- What stands under words that our AI translated, and the press that shows the original. Reference: the note under a translated post on X. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  let { original = $bindable(false) }: { original?: boolean } = $props();
  const w = pickGamePageWords(getWords().locale).translated;
</script>

<div class="translated" data-state={original ? "original" : "translated"}>
  <small>{w.from}</small>
  <Button variant="plain" onclick={() => (original = !original)}>{original ? w.again : w.original}</Button>
</div>

<style>
  .translated {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-2);
  }
  small {
    color: var(--pg-soft);
  }
</style>
