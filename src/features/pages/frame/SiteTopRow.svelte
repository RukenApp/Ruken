<!-- The public pages' top row (public.html): the word Ruken leads Home, Sign in is a link, and smaller buttons leave a
     phone room for the Menu button. It is apart from TopRow so the feed, which draws that one, doesn't download this. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import GamepadHelpButton from "../../../lib/ui/GamepadHelpButton.svelte";
  import LanguageButton from "../../../lib/ui/LanguageButton.svelte";
  import Wordmark from "../../../lib/ui/Wordmark.svelte";
  import { getWords } from "../../../lib/ui/words.ts";

  const words = getWords();

  let {
    home,
    beta,
    signIn,
    menubar,
    onlanguage,
    buttons,
  }: {
    home: string;
    /** "Private beta", while Ruken is invite only. */
    beta?: string | null;
    /** Where Sign in leads. Without it the person is signed in. */
    signIn?: string;
    /** Lets the gamepad's back triggers move along the row. */
    menubar: boolean;
    onlanguage: () => void;
    buttons: Snippet;
  } = $props();
</script>

<header class="top" data-pad-menubar={menubar ? "" : undefined} data-state={signIn ? "signed-out" : "signed-in"}>
  <!-- eslint-disable svelte/no-navigation-without-resolve -- The caller supplies the full addresses. -->
  <span class="where">
    <a class="mark" href={home}>
      <Wordmark />{#if beta}<small>{beta}</small>{/if}
    </a>
  </span>
  <GamepadHelpButton />
  <LanguageButton onCard onclick={onlanguage} />
  {#if signIn}<a class="signin" href={signIn}>{words.common.signIn}</a>{/if}
  <!-- eslint-enable svelte/no-navigation-without-resolve -->
  {@render buttons()}
</header>

<style>
  .top {
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--site-row);
    padding: 0 var(--edge);
    border-bottom: var(--thin-line) solid var(--site-line);
    background: var(--pg-bg);
  }
  .top > :global(*) {
    flex: none;
  }
  .where {
    flex: 1 1 0;
    min-width: min-content;
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    text-decoration: none;
  }
  .mark {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
  }
  small {
    margin-top: var(--space-1);
    color: var(--sage);
    font: var(--weight-strong) var(--text-xs) / 1 var(--font-text);
    white-space: nowrap;
  }
  .top > .signin {
    flex: 0 1 auto;
    padding: 0 var(--space-3);
    text-align: center;
  }
  .top :global(.wordmark) {
    font-size: 1.75rem;
  }
  .top :global(:is(.lang, .padq, .round)) {
    width: var(--target-small);
    min-width: 0;
    height: var(--target-small);
    min-height: 0;
  }
  .top :global(.icon) {
    width: var(--icon-small);
    height: var(--icon-small);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .top {
      gap: var(--space-1);
    }
    .top :global(.wordmark) {
      font-size: min(1.625rem, 8vw);
    }
    .top > .signin {
      padding-inline: var(--space-2);
    }
  }
  /* Words at twice their size leave a phone no room for Sign in. The menu has it too. */
  @media (max-width: 15rem) {
    .signin {
      display: none;
    }
  }
</style>
