<!-- One room of a game, studio.html .room: its picture, its name, a line that says what is in it, and a red count of what is new there.
     Reference: Xbox Game Pass. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import CountBadge from "../../lib/ui/CountBadge.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { IconName } from "../../lib/ui/icons.ts";

  let {
    icon,
    title,
    line,
    href,
    fresh = 0,
  }: {
    icon: IconName;
    title: string;
    /** It says how many are new too, as the count isn't read aloud. */ line: string;
    href: string;
    fresh?: number;
  } = $props();
</script>

<a
  class="panel tile room"
  data-sveltekit-preload-data={href.endsWith("/try") ? "off" : undefined}
  href={resolve(href as "/make")}
>
  <span class="mark"><Icon name={icon} size="small" /></span>
  <span class="group"><b>{title}</b> <span class="hint">{line}</span></span>
  {#if fresh}<CountBadge count={fresh} />{:else}<Icon name="next" size="small" />{/if}
</a>

<style>
  a.room {
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-small);
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--target-small);
    height: var(--target-small);
    border-radius: var(--radius-field);
    background: var(--felt);
    color: var(--pay-light);
  }
  .group {
    gap: var(--space-1);
  }
  .hint {
    font-size: var(--text-sm);
    line-height: var(--line-tight);
  }
  .room > :global(.icon) {
    color: var(--sage);
  }
</style>
