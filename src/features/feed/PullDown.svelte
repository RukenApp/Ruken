<!-- Pulling the first clip down asks for the feed again (Instagram). It comes with the first touch, so the feed opens without it. -->
<script lang="ts">
  import { onMount } from "svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";

  let {
    pager: over,
    from,
    onpull,
    onend,
  }: {
    pager: () => HTMLElement;
    from: { clientX: number; clientY: number };
    onpull: () => void;
    onend: () => void;
  } = $props();
  const FAR_PX = 72;
  let pulled = $state(0);

  onMount(() => {
    const pager = over();
    const move = ({ touches: [at] }: TouchEvent) => {
      if (!at) return;
      const down = at.clientY - from.clientY;
      pulled = pager.scrollTop > 0 || down < Math.abs(at.clientX - from.clientX) ? 0 : Math.min(FAR_PX, down / 2);
    };
    const letGo = () => {
      if (pulled === FAR_PX) onpull();
      onend();
    };
    pager.addEventListener("touchmove", move, { passive: true });
    pager.addEventListener("touchend", letGo);
    pager.addEventListener("touchcancel", onend);
    return () => {
      pager.removeEventListener("touchmove", move);
      pager.removeEventListener("touchend", letGo);
      pager.removeEventListener("touchcancel", onend);
    };
  });
</script>

{#if pulled > 0}
  <div style:translate="0 {pulled}px" data-pull={pulled === FAR_PX ? "far" : "short"}><Spinner /></div>
{/if}

<style>
  div {
    position: absolute;
    z-index: 1;
    inset: calc(-1 * var(--space-7)) 0 auto;
    display: grid;
    place-items: center;
    height: var(--space-7);
  }
</style>
