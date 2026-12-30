<!-- A small still or silent loop of a clip, with a mark: the video's length, or a picture mark (components.md section
     7). The one picked carries a ring of the page's colour. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    kind = "video",
    length,
    label,
    on = false,
    picture,
    onclick,
  }: {
    kind?: "video" | "picture";
    length?: string;
    label: string;
    on?: boolean;
    picture?: Snippet;
    onclick?: () => void;
  } = $props();
</script>

<button
  type="button"
  class="thumb"
  class:on
  aria-label={[words.clip[kind], label, length].filter(Boolean).join(" ")}
  data-kind={kind}
  aria-pressed={on}
  data-state={on ? "on" : kind}
  onclick={event => {
    event.currentTarget.focus({ preventScroll: true });
    onclick?.();
  }}
>
  <span class="pic">{@render picture?.()}</span>
  <span class="mark" aria-hidden="true">
    {#if kind === "video"}<Icon name="play" size="small" filled />{length ?? words.clip.video}{:else}<Icon
        name="image"
        size="small"
      />{/if}
  </span>
</button>

<style>
  .thumb {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--radius-box);
    background: var(--felt-deep);
    cursor: pointer;
  }
  .on {
    box-shadow: 0 0 0 var(--ring-width) var(--pg-accent);
  }
  .pic {
    position: absolute;
    inset: 0;
    display: block;
  }
  .pic :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .mark {
    position: absolute;
    bottom: var(--space-1);
    left: var(--space-1);
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--felt-deep);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-xs) / 1 var(--font-text);
  }
  .mark :global(.icon) {
    width: var(--space-4);
    height: var(--space-4);
  }
</style>
