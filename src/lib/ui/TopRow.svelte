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

<header class="top" class:feed={!!center} class:solid={!overClip} data-state={signedOut ? "signed-out" : "signed-in"}>
  {#if center}
    <div class="start"><Wordmark overClip/><span>{#if left}{@render left()}{/if}</span></div>
    <div class="center">{@render center()}</div>
    <div class="end"><GamepadHelpButton overClip/>{#if buttons}{@render buttons()}{/if}</div>
  {:else}
  {#if onback}<IconButton icon="back" data-pad-back="" label={words.common.back} {overClip} onclick={onback} />{/if}
  <span class="where">
    {#if title}<span class="title">{title}</span>{:else}<Wordmark {overClip} />{/if}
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
  .feed {position:absolute;inset:var(--feed-top) var(--feed-top) auto;display:grid;grid-template-columns:1fr minmax(0,var(--feed-tabs)) 1fr;padding:0;min-height:0}
  .start > span {display:none}
  .end {display:flex;justify-self:end;gap:var(--space-2)}
  @media (orientation: landscape) {
    .start :global(.wordmark) { display: none; }
    .start { min-width: var(--feed-menu); }
  }
  /* Keep the tab strip centered when both sides have room for the menu. */
  @media (orientation: landscape) and (min-width: 48rem) {
    .feed { grid-template-columns: minmax(var(--feed-menu), 1fr) minmax(0, var(--feed-tabs)) minmax(var(--feed-menu), 1fr); }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) { .feed { min-height: var(--target-big); } }
  @media (max-width:37.5rem) and (orientation:portrait) {
    .feed{top:var(--feed-edge);inset-inline:var(--space-2);grid-template-columns:var(--target-small) minmax(0,1fr) var(--target-small);gap:var(--space-1)}
    .start :global(.wordmark){display:none}
    .start > span{display:flex}
    .end :global(.padq){position:absolute;top:calc(100% + var(--space-2));right:0}
  }
</style>
