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
    site,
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
    /** A public page (public.html): the word Ruken is a link, Sign in is one too when it is given, and smaller buttons
     *  leave a phone room for the Menu button. `menubar` lets the gamepad's back triggers move along the row. */
    site?: { home: string; signIn?: string; menubar?: boolean };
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

<header class="top" class:feed={!!center} class:no-left={!left} class:site class:solid={!overClip} data-pad-menubar={site?.menubar ? "" : undefined} data-state={signedOut ? "signed-out" : "signed-in"}>
  {#if center}
    <div class="start"><Wordmark overClip/><span>{#if left}{@render left()}{/if}</span></div>
    <div class="center">{@render center()}</div>
    <div class="end"><GamepadHelpButton overClip/>{#if buttons}{@render buttons()}{/if}</div>
  {:else if site}
    <!-- eslint-disable svelte/no-navigation-without-resolve -- The caller supplies the full addresses. -->
    <span class="where"><a href={site.home}><Wordmark /></a></span>
    <GamepadHelpButton />
    <LanguageButton onCard onclick={onlanguage} />
    {#if site.signIn}<a class="signin" href={site.signIn}>{words.common.signIn}</a>{/if}
    <!-- eslint-enable svelte/no-navigation-without-resolve -->
    {#if buttons}{@render buttons()}{/if}
  {:else}
  {#if onback}<IconButton icon="back" data-pad-back="" label={words.common.back} {overClip} onclick={onback} />{/if}
  <span class="where">
    {#if title !== undefined}<span class="title">{title}</span>{:else}<Wordmark {overClip} />{/if}
  </span>
  {#if buttons}{@render buttons()}{/if}
  {#if signedOut}<Button variant={overClip ? "main" : "quiet"} {overClip} onclick={onsignin}>{words.common.signIn}</Button>{/if}
  <GamepadHelpButton {overClip} />
  <LanguageButton {overClip} onclick={onlanguage} />
  {/if}
</header>

<style>
  .top { position: sticky; top: 0; z-index: var(--layer-top); display: flex; align-items: center; gap: var(--space-3); min-height: var(--top-row-height); padding: var(--space-3) var(--edge); }
  .solid { background: var(--pg-bg); }
  .top > :global(*) { flex: none; }
  .where { flex: 1 1 0; min-width: 0; overflow: hidden; }
  .title { display: block; font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  @media (max-width: 37.5rem) and (orientation: portrait) { .top { gap: var(--space-2); } }
  .site { gap: var(--space-2); min-height: var(--site-row); padding-block: 0; border-bottom: var(--thin-line) solid var(--site-line); }
  .site .where { overflow: visible; }
  .site a { display: inline-flex; align-items: center; min-height: var(--target-small); border-radius: var(--radius-chip); color: var(--chalk); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); text-decoration: none; }
  .site :global(.wordmark) { font-size: 1.75rem; }
  .site .signin { padding: 0 var(--space-3); }
  .site :global(:is(.lang, .padq, .round)) { width: var(--target-small); min-width: 0; height: var(--target-small); min-height: 0; }
  .site :global(.icon) { width: var(--icon-small); height: var(--icon-small); }
  @media (max-width: 37.5rem) and (orientation: portrait) { .site { gap: var(--space-1); } .site :global(.wordmark) { font-size: min(1.625rem, 8vw); } .site .signin { padding-inline: var(--space-2); } }
  /* Words at twice their size leave a phone no room for Sign in. The menu has it too. */
  @media (max-width: 15rem) { .site .signin { display: none; } }
  .feed { position: absolute; inset: var(--feed-top) var(--feed-edge) auto; display: grid; grid-template-columns: minmax(var(--feed-menu), 1fr) minmax(0, var(--feed-tabs)) minmax(var(--feed-menu), 1fr); padding: 0; min-height: 0; }
  @media (min-width: 37.5625rem) and (min-height: 31.3125rem) and (max-width: 48rem),
         (orientation: landscape) and (min-height: 31.3125rem) and (max-width: 37.5rem) {
    :global(html[data-pad="on"]) .feed { --feed-menu: calc(var(--target) + var(--space-2) + var(--feed-round)); }
  }
  .start > span { display: none; }
  .center { min-width: 0; }
  .end { display: flex; justify-self: end; gap: var(--space-2); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .feed { grid-template-columns: var(--target-small) minmax(0, 1fr) var(--target-small); gap: var(--space-1); }
    .feed.no-left { grid-template-columns: 1fr var(--target-small); }
    .feed.no-left .start, .start :global(.wordmark) { display: none; }
    .start > span { display: flex; }
    .center { justify-self: center; }
    .end :global(.padq) { position: absolute; top: calc(100% + var(--space-2)); right: 0; }
  }
  @media (max-height: 31.25rem) and (orientation: landscape),
         (min-width: 68.75rem) and (min-height: 37.5rem) {
    .start :global(.wordmark) { display: none; }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) and (width < 48rem) {
    .feed { grid-template-columns: var(--feed-menu) minmax(0, var(--feed-tabs)) 1fr; }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .feed { min-height: var(--target-big); gap: var(--space-1); }
  }
</style>
