<!-- Xbox Game Pass membership steps. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import AppShell from "../../lib/ui/AppShell.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let {
    children,
    onback,
    signedOut = false,
    onsignin,
    busy = false,
  }: {
    children: Snippet;
    onback?: () => void;
    signedOut?: boolean;
    onsignin?: () => void;
    busy?: boolean;
  } = $props();
  let language = $state(false);
</script>

<AppShell>
  <div class="rk-solid" inert={busy}>
    {#if onback}
      <TopRow {signedOut} {onsignin} onlanguage={() => (language = true)} {onback} />
    {/if}
    {@render children()}
  </div>
  {#if language}<LanguagePicker bind:open={language} />{/if}
</AppShell>

<style>
  .rk-solid :global(main) {
    width: min(var(--page-width), 100% - 2 * var(--edge));
    margin: auto;
    padding-block: var(--space-3) var(--space-6);
    display: grid;
    gap: var(--space-5);
    align-items: start;
  }
  .rk-solid :global(h1) {
    margin: 0;
    font: var(--weight-text) var(--title-lg)/1.05 var(--font-display);
  }
  .rk-solid :global(main p) {
    margin: 0;
  }
  .rk-solid :global(main :is(input, button, a)) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-3));
  }
  .rk-solid :global(.button.main) {
    min-height: var(--target-big);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    .rk-solid :global(main) {
      gap: var(--space-3);
      padding-top: 0;
    }
    .rk-solid :global(h1) {
      font-size: var(--title-md);
    }
    .rk-solid :global(.button.main) {
      min-height: var(--target);
    }
    .rk-solid > :global(header.top) {
      min-height: var(--target);
      padding-block: var(--space-2);
      gap: var(--space-1);
    }
    .rk-solid :global(header.top .button) {
      padding-inline: var(--space-3);
      font-size: var(--text-sm);
    }
  }
</style>
