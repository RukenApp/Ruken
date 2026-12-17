<!-- Instagram Reels. Wrap the single Sound control. The pager calls sound.leave on departure. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { sound } from "./sound.ts";

  let { children }: { children: Snippet } = $props();
</script>

<span data-sound-cue={$sound.cue ? "on" : "off"}>{@render children()}</span>

<style>
  span { display: inline-flex; border-radius: var(--radius-round); }
  [data-sound-cue="on"] { box-shadow: var(--sound-still); }
  @media (prefers-reduced-motion: no-preference) {
    [data-sound-cue="on"] { animation: soundpulse var(--move-sound); }
  }
  @keyframes soundpulse {
    from { box-shadow: var(--sound-start); }
    to { box-shadow: var(--sound-end); }
  }
</style>
