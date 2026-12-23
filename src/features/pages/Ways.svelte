<!-- A row of links drawn as buttons, for the public pages: the first is the blue main one, the rest are outlined.
     Reference: Linktree. -->
<script lang="ts">
  import type { MenuLink } from "./frame/menu.ts";

  let { ways, first = false }: {
    ways: readonly MenuLink[];
    /** Whether a gamepad's first press lands on the main one. One row on a page. */
    first?: boolean;
  } = $props();
</script>

<div>
  {#each ways as { label, href }, at (href)}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The page's own list holds full addresses, and links.test.ts checks each. -->
    <a {href} class:main={at === 0} data-pad-first={first && at === 0 ? "" : undefined}>{label}</a>
  {/each}
</div>

<style>
  div { display: flex; flex-wrap: wrap; gap: var(--space-3); width: 100%; }
  a { display: inline-flex; align-items: center; justify-content: center; min-height: var(--target); padding: var(--space-2) var(--space-6); border: var(--line) solid color-mix(in srgb, var(--sage) 60%, transparent); border-radius: var(--radius-button); color: var(--chalk); font: var(--weight-strong) 1.125rem / var(--line-tight) var(--font-text); text-align: center; text-decoration: none; }
  a:hover { background: var(--wash); }
  .main, .main:hover { border-color: transparent; background: var(--pay); }
  @media (max-width: 37.5rem) and (orientation: portrait) { a { width: 100%; } }
</style>
