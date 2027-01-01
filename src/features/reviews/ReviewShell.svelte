<!-- Xbox Game Pass game details, with a return to Play when paused. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PageMenu from "../shell/PageMenu.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import PageColours, { type PageLook } from "../../lib/ui/PageColours.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";

  let {
    look,
    name,
    heading,
    fromPlay,
    onback,
    onkeep,
    children,
  }: {
    look?: PageLook | null;
    name: string;
    heading: string;
    fromPlay?: boolean;
    onback: () => void;
    onkeep: () => void;
    children: Snippet;
  } = $props();
  const w = pickReviewWords(getWords().locale);
  let language = $state(false);
</script>

<PageColours {look}>
  <div class="screen rk-solid" class:playing={fromPlay} data-themed={!!look && look.main === look.text}>
    {#if fromPlay}
      <div class="pausebar"><Button onclick={onkeep}><Icon name="play" filled />{w.keepPlaying}</Button></div>
    {:else}
      <PageMenu />
      <TopRow title={name} {onback} onlanguage={() => (language = true)} />
      {#if language}<LanguagePicker bind:open={language} />{/if}
    {/if}
    <main class="sub">
      <header class="hd">
        <small>{name}</small>
        <h1>{heading}</h1>
      </header>
      {@render children()}
    </main>
  </div>
</PageColours>

<style>
  .screen {
    background: var(--pg-bg);
    color: var(--pg-text);
    min-height: 100dvh;
    padding-left: var(--menu-beside);
    overflow-wrap: anywhere;
  }
  /* From a paused game the one way on is back to it: no menu, and no room for one. */
  .screen.playing {
    padding-left: 0;
  }
  .pausebar {
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    display: flex;
    justify-content: center;
    padding: var(--space-2);
    background: var(--keys-bg);
  }
  .sub {
    max-width: calc(var(--talk-width) + 2 * var(--edge));
    margin: auto;
    padding: var(--edge);
  }
  .hd {
    margin-bottom: var(--space-4);
  }
  h1 {
    margin: 0;
    font: var(--pg-title-weight) var(--title-lg)/var(--line-tight) var(--pg-font);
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
    --pay-off: var(--pg-main);
    --done: var(--pg-card);
  }
  [data-themed="true"] :global(.button.main),
  [data-themed="true"] :global(.maker) {
    background: var(--pg-main);
    color: var(--pg-card);
  }
  [data-themed="true"] :global([aria-checked="true"] .thumb) {
    background: var(--pg-card);
  }
  [data-themed="true"] :global(:focus-visible) {
    outline-color: var(--pg-text);
  }
  [data-themed="true"] .pausebar :global(:focus-visible) {
    outline-color: var(--ring);
  }
  [data-themed="true"] :global(.top button:not(.rk-glass)) {
    background: var(--pg-card);
    color: var(--pg-text);
  }
</style>
