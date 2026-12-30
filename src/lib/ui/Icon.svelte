<!-- One picture from Ruken's set. Pictures are never the only name of a control: the control carries the words. -->
<script lang="ts">
  import { icons, type IconName } from "./icons.ts";

  let {
    name,
    filled = false,
    size = "normal",
  }: { name: IconName; filled?: boolean; size?: "normal" | "small" | "big" } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- the drawings are our own constants in icons.ts, never from a person -->
<svg class="icon {size}" class:filled viewBox="0 0 24 24" aria-hidden="true">{@html icons[name]}</svg>

<style>
  .icon {
    width: var(--icon);
    height: var(--icon);
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .small {
    width: var(--icon-small);
    height: var(--icon-small);
  }
  .big {
    width: calc(var(--icon) * 1.5);
    height: calc(var(--icon) * 1.5);
  }
  .filled {
    fill: currentColor;
  }
  :global(.over-clip) .icon {
    filter: var(--glass-icon);
  }
</style>
