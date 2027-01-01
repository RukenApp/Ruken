<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickUsingWords } from "../../lib/words/using/index.ts";
  import { words } from "./controls.svelte.ts";

  let { studio = false }: { /** It is a studio's, so its team sees it. */ studio?: boolean } = $props();
  const w = words(),
    { team } = pickUsingWords(getWords().locale);
</script>

<p><Icon name="lock" size="small" />{studio ? team : w.private}</p>

<style>
  p {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    color: var(--sage);
    margin: 0;
    font-size: var(--text-sm);
  }
</style>
