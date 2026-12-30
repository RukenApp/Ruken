<!-- Where a story stands: Ruken's felt page, or a bright stand-in clip for glass to read over. `pad` shows the story as
     it is while a gamepad is in use; `column` stands fields in a card-wide column. It mounts the gamepad keyboard, as
     AppShell does on a page. Not part of the library. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import GamepadKeyboard from "../lib/ui/GamepadKeyboard.svelte";
  let {
    clip = false,
    pad = false,
    column = false,
    children,
  }: { clip?: boolean; pad?: boolean; column?: boolean; children: Snippet } = $props();

  $effect(() => {
    if (!pad) return;
    document.documentElement.dataset.pad = "on";
    return () => delete document.documentElement.dataset.pad;
  });
</script>

<main class="stage" class:clip>
  {#if column}<div class="column">{@render children()}</div>{:else}{@render children()}{/if}
</main>
<GamepadKeyboard />

<style>
  .stage {
    min-height: 100vh;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    padding: var(--space-5);
    background: var(--felt);
  }
  .column {
    display: grid;
    gap: var(--space-4);
    width: 100%;
    max-width: var(--card-width-upright);
  }
  .clip {
    background: linear-gradient(180deg, var(--pay-light), var(--sage) 55%, var(--done));
  }
</style>
