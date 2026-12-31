<!-- A row of links drawn as buttons, for the public pages: the first is the blue main one, the rest are outlined.
     Reference: Linktree. -->
<script lang="ts">
  import type { MenuLink } from "./frame/menu.ts";
  import LinkButton from "./LinkButton.svelte";

  let {
    ways,
    first = false,
  }: {
    ways: readonly MenuLink[];
    /** Whether a gamepad's first press lands on the main one. One row on a page. */
    first?: boolean;
  } = $props();
</script>

<div>
  {#each ways as { label, href }, at (href)}
    <LinkButton {href} look={at === 0 ? "main" : "line"} data-pad-first={first && at === 0 ? "" : undefined}>
      {label}
    </LinkButton>
  {/each}
</div>

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    width: 100%;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    div > :global(a) {
      width: 100%;
    }
  }
</style>
