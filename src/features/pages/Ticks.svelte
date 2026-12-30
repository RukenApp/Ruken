<!-- A list of things that are so, on a public page (public.html), each with a tick
     or another drawing. Reference: Linktree. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import type { IconName } from "../../lib/ui/icons.ts";

  let { lines, icon = "check" }: { lines: readonly string[]; icon?: IconName } = $props();
</script>

<ul data-state="ready">
  {#each lines as line (line)}<li><Icon name={icon} size="small" /><span>{line}</span></li>{/each}
</ul>

<style>
  ul {
    display: grid;
    gap: 0.875rem;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.875rem;
    overflow-wrap: break-word;
    font: var(--weight-text) 1.125rem / var(--line-text) var(--font-text);
  }
  li > :global(.icon) {
    margin-top: 0.125rem;
    color: var(--pay-light);
  }
</style>
