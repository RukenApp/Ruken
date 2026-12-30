<!-- Xbox Game Pass's one card with one action: this game can't start in this browser. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickBrowserWords } from "../../lib/words/browser/index.ts";

  let { name, onback }: { name: string; onback: () => void } = $props();
  const words = getWords(),
    w = pickBrowserWords(words.locale);
</script>

<Card open title={w.needs(name)} onclose={onback}>
  <p>{w.how}</p>
  <Button wide data-pad-first="" onclick={onback}>{words.gameLoading.back}</Button>
</Card>

<style>
  p {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-md);
  }
</style>
