<!-- Game Pass share card. Keep the quiet zone free of artwork. -->
<script lang="ts">
  import { qrPath } from "./qr.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    name,
    link,
    label = words.qr.label(name),
    size = "normal",
  }: {
    name: string;
    face?: string;
    link?: string;
    label?: string;
    size?: "small" | "normal";
  } = $props();

  const path = $derived(qrPath(link ?? name));
</script>

<figure class="qr {size}" role="img" aria-label={label} data-state={path ? "ready" : "link"}>
  {#if path}
    <svg viewBox="-4 -4 49 49" aria-hidden="true" shape-rendering="crispEdges"><path d={path} /></svg>
  {:else}{link}{/if}
</figure>

<style>
  .qr {
    position: relative;
    display: grid;
    place-items: center;
    width: calc(var(--crop-size) * 0.9);
    aspect-ratio: 1;
    margin: 0;
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--chalk);
  }
  .small {
    width: calc(var(--crop-size) * 0.6);
    padding: var(--space-3);
  }
  svg {
    width: 100%;
    height: 100%;
    fill: var(--felt-deep);
  }
  @media (max-height: 31.25rem) {
    .qr {
      width: var(--qr-side);
    }
  }
</style>
