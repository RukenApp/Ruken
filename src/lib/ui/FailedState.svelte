<!-- What a list or page shows when it didn't load (components.md section 6): a title that says what didn't load, and
     Try again. The Loader's failed state; Try again moves it back to loading. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    title = words.list.didntLoad,
    line = words.list.failedLine,
    trying = false,
    onretry,
  }: { title?: string; line?: string; trying?: boolean; onretry?: () => void } = $props();
</script>

<div class="failed" role="alert" data-state={trying ? "trying" : "failed"}>
  <h3>{title}</h3>
  <p>{line}</p>
  <Button variant="quiet" state={trying ? "busy" : "rest"} busyWord={words.common.loading} onclick={onretry}>
    {words.common.tryAgain}
  </Button>
</div>

<style>
  .failed {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-4);
    text-align: center;
    color: var(--chalk);
  }
  h3 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  p {
    max-width: 28rem;
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
</style>
