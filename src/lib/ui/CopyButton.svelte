<!-- Copy, then Copied (components.md section 4). -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { text, label = words.copy.copy, copied = $bindable(false) }: { text: string; label?: string; copied?: boolean } = $props();

  async function copy(): Promise<void> {
    // Copied shows only once the words are really on the clipboard; a refused copy leaves Copy to try again.
    copied = await (navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false));
  }
</script>

<button type="button" class="copy" data-state={copied ? "copied" : "rest"} onclick={copy}>
  <Icon name={copied ? "check" : "link"} size="small" />{copied ? words.copy.copied : label}
</button>

<style>
  .copy { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--target); padding: 0 var(--space-5); border: 0; border-radius: var(--radius-button); background: var(--felt-raised); color: var(--chalk); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); cursor: pointer; }
  [data-state="copied"] { background: var(--done); color: var(--chalk); }
</style>
