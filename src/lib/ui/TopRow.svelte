<!-- The sticky top row (components.md section 2): Back on the left, where you are (a title or the wordmark), then the
     page's own buttons, then Sign in when signed out, Gamepad help while a pad is in use, and Language on the right.
     Reference: Game Pass (the frame). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import GamepadHelpButton from "./GamepadHelpButton.svelte";
  import IconButton from "./IconButton.svelte";
  import LanguageButton from "./LanguageButton.svelte";
  import Wordmark from "./Wordmark.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    title,
    overClip = false,
    signedOut = false,
    onback,
    onsignin,
    onlanguage,
    center,
    left,
    buttons,
  }: {
    title?: string;
    overClip?: boolean;
    signedOut?: boolean;
    onback?: () => void;
    onsignin?: () => void;
    onlanguage?: () => void;
    center?: Snippet;
    left?: Snippet;
    buttons?: Snippet;
  } = $props();
</script>

<header
  class="top"
  class:feed={!!center}
  class:no-left={!left}
  class:solid={!overClip}
  data-state={signedOut ? "signed-out" : "signed-in"}
>
  {#if center}
    <div class="start">
      <Wordmark overClip /><span>
        {#if left}{@render left()}{/if}
      </span>
    </div>
    <div class="center">{@render center()}</div>
    <div class="end">
      <GamepadHelpButton overClip />{#if buttons}{@render buttons()}{/if}
    </div>
  {:else}
    {#if onback}<IconButton icon="back" data-pad-back="" label={words.common.back} {overClip} onclick={onback} />{/if}
    <span class="where">
      {#if title !== undefined}<span class="title">{title}</span>{:else}<Wordmark {overClip} />{/if}
    </span>
    {#if buttons}{@render buttons()}{/if}
    {#if signedOut}<Button variant={overClip ? "main" : "quiet"} {overClip} onclick={onsignin}>
        {words.common.signIn}
      </Button>{/if}
    <GamepadHelpButton {overClip} />
    <LanguageButton {overClip} onclick={onlanguage} />
  {/if}
</header>

<style>
  .top {
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--top-row-height);
    padding: var(--space-3) var(--edge);
  }
  .solid {
    background: var(--pg-bg);
  }
  .top > :global(*) {
    flex: none;
  }
  .where {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
  }
  /* A title may be cut short, our own name isn't: a longer Sign in takes two lines instead. */
  .where:has(:global(.wordmark)) {
    min-width: max-content;
  }
  .top > :global(.button) {
    flex: 0 1 auto;
  }
  .title {
    display: block;
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .top {
      gap: var(--space-2);
    }
    /* With Gamepad help there too, a narrower Sign in keeps the whole row on the screen. */
    :global(html[data-pad="on"]) .top[data-state="signed-out"] > :global(.button) {
      padding-inline: var(--space-3);
    }
    /* So does a longer word for it. */
    .top[data-state="signed-out"]:not(:lang(en)) > :global(.button) {
      padding-inline: var(--space-3);
    }
  }
  /* On the narrowest screens, and with large letters, the title has a row of its own under the buttons. */
  @media (max-width: 26rem) {
    .top[data-state="signed-out"]:not(.feed):has(.title) {
      flex-wrap: wrap;
      justify-content: end;
    }
    .top[data-state="signed-out"]:has(.title) > :global(.button) {
      margin-left: auto;
    }
    .top[data-state="signed-out"]:has(.title) > .where {
      order: 1;
      flex-basis: 100%;
    }
    .top > :global(.button) {
      white-space: nowrap;
    }
  }
  /* A page zoomed in until it is this low has no room for a row that stays. */
  @media (max-height: 18rem) {
    .top:not(.feed) {
      position: static;
    }
  }
  .feed {
    position: absolute;
    inset: calc(var(--feed-top) + var(--window-top)) var(--feed-edge) auto;
    border: 0;
    display: grid;
    grid-template-columns: minmax(var(--feed-menu), 1fr) minmax(0, var(--feed-tabs)) minmax(var(--feed-menu), 1fr);
    padding: 0;
    min-height: 0;
  }
  @media (min-width: 37.5625rem) and (min-height: 31.3125rem) and (max-width: 48rem),
    (orientation: landscape) and (min-height: 31.3125rem) and (max-width: 37.5rem) {
    :global(html[data-pad="on"]) .feed {
      --feed-menu: calc(var(--target) + var(--space-2) + var(--feed-round));
    }
  }
  .start > span {
    display: none;
  }
  .center {
    min-width: 0;
  }
  .end {
    display: flex;
    justify-self: end;
    gap: var(--space-2);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .feed {
      grid-template-columns: var(--target-small) minmax(0, 1fr) var(--target-small);
      gap: var(--space-1);
    }
    .feed.no-left {
      grid-template-columns: 1fr var(--target-small);
    }
    .feed.no-left .start,
    .start :global(.wordmark) {
      display: none;
    }
    .start > span {
      display: flex;
    }
    .center {
      justify-self: center;
    }
    .end :global(.padq) {
      position: absolute;
      top: calc(100% + var(--space-2));
      right: 0;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape),
    (min-width: 68.75rem) and (min-height: 37.5rem) {
    .start :global(.wordmark) {
      display: none;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) and (width < 48rem) {
    .feed {
      grid-template-columns: var(--feed-menu) minmax(0, var(--feed-tabs)) 1fr;
    }
  }
  /* Zoomed in until it is this narrow, the tabs take a row under the menu. */
  @media (max-height: 31.25rem) and (orientation: landscape) and (max-width: 26rem) {
    .feed {
      grid-template-columns: 1fr auto;
    }
    .center {
      grid-area: 2 / 1 / 3 / 3;
    }
    .end {
      grid-area: 1 / 2 / 2 / 3;
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .feed {
      min-height: var(--target-big);
      gap: var(--space-1);
    }
    /* What a computer's menu has already (Search). */
    .top :global([data-in-menu]) {
      display: none;
    }
  }
</style>
