<!-- Xbox Game Pass game page colours and navigation. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import PageColours, { type PageLook } from "../../lib/ui/PageColours.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PageMenu from "../shell/PageMenu.svelte";

  let {
    look,
    name,
    onback,
    children,
  }: {
    look?: PageLook | null;
    name: string;
    onback: () => void;
    children: Snippet<[() => void]>;
  } = $props();
  let language = $state(false);
  function onlanguage() {
    language = true;
  }
</script>

<PageColours {look}>
  <div class="screen rk-solid" data-themed={!!look && look.main === look.text}>
    <PageMenu />
    <TopRow title={name} {onback} {onlanguage} />
    {#if language}<LanguagePicker bind:open={language} />{/if}
    {@render children(onlanguage)}
  </div>
</PageColours>

<style>
  .screen {
    min-height: 100dvh;
    padding-left: var(--menu-beside);
    background: var(--pg-bg);
    color: var(--pg-text);
  }
  [data-themed="true"] {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --felt-deep: var(--pg-card);
    --chalk: var(--pg-text);
    --pay: var(--pg-text);
    --pay-light: var(--pg-text);
    --sage: var(--pg-text);
    --toast-edge: var(--pg-text);
    --coral: var(--pg-text);
    --coral-light: var(--pg-text);
    --wrong: var(--pg-text);
    --done: var(--pg-card);
  }
  [data-themed="true"] :global(.button.main),
  [data-themed="true"] :global(.maker) {
    background: var(--pg-text);
    color: var(--pg-card);
  }
  [data-themed="true"] :global(:focus-visible) {
    outline-color: var(--pg-text);
  }
  [data-themed="true"] :global(.top button:not(.rk-glass)) {
    background: var(--pg-card);
    color: var(--pg-text);
  }
</style>
