<!-- A store that didn't load, on the game page and on its own page. Reference: Xbox Game Pass (say what failed, one button). -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import type { StoreView } from "./rows.ts";

  let { store, retry }: { store: StoreView; retry?: () => Promise<void> } = $props();
  const words = getWords();
  let trying = $state(false);

  async function again() {
    trying = true;
    // A read that fails again leaves this here, with its button.
    await retry?.().catch(() => {});
    trying = false;
    await tick();
    // The store that loaded took this button away. Someone using keys or a pad goes on from the store's first button.
    const { way, pad } = document.documentElement.dataset;
    if (document.activeElement === document.body && (way === "keys" || pad === "on"))
      giveFocus(
        document.querySelector<HTMLElement>("[data-store] button") ??
          document.querySelector<HTMLElement>("[data-pad-back]"),
      );
  }
</script>

<div class="failed" role="alert">
  <b>{store.heading}</b>
  <span>{store.line}</span>
  <Button wide state={trying ? "busy" : "rest"} busyWord={words.common.loading} onclick={again}>
    {words.common.tryAgain}
  </Button>
</div>

<style>
  .failed {
    display: grid;
    gap: var(--space-2);
    color: var(--pg-text);
  }
  b {
    font-weight: var(--weight-strong);
  }
  span {
    color: var(--pg-soft);
  }
</style>
