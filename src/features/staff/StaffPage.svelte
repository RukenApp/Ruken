<!-- Xbox Game Pass tiles, arranged as in staff.html. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import RoomsButton from "./RoomsButton.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { Room } from "./jobs.ts";
  import { visit } from "./views.ts";
  let { title, room, back, onback, phase, blocked = false, children, side }: {
    onback?: () => void; blocked?: boolean; title: string; room?: Room; back?: string; phase: string; children: Snippet; side?: Snippet;
  } = $props();
  let language = $state(false), sideHeight = $state(0);
  /** A room itself, and not a case in one. The room list beside it says its name, and is the way back. */
  const list = $derived(!!room && (!back || back === "/staff/desk"));
  /** WebKit doesn't always leave a control's scroll margin by itself. A press by hand moves nothing under the finger. */
  function clear({ target }: FocusEvent) {
    if (target instanceof Element && target.matches(":focus-visible")) target.scrollIntoView({ block: "nearest" });
  }
</script>

<div class="staff rk-solid" data-plain data-staff-room={room} data-state={phase}>
  <div class="wrap" class:list inert={blocked}><TopRow {title} onback={onback ?? (back ? () => visit(back) : undefined)} onlanguage={() => language = true}>
    {#snippet buttons()}<RoomsButton />{/snippet}
  </TopRow></div>
  {#if language}<LanguagePicker bind:open={language} />{/if}
  <main class:split={!!side} onfocusin={clear}>
    <div class="column" inert={blocked}>{#if list}<h1 class="unseen">{title}</h1>{/if}{@render children()}</div>
    {#if side}<aside class="column" bind:offsetHeight={sideHeight} style:--side-height={`${sideHeight / 16}rem`}>{@render side()}</aside>{/if}
  </main>
</div>

<style>
  .wrap { display: contents; }
  .staff { min-height: 100dvh; background: var(--felt); color: var(--chalk); overflow-wrap: anywhere; font: var(--weight-text) var(--text-md)/var(--line-text) var(--font-text); }
  main, .column { display: grid; gap: var(--space-4); min-width: 0; align-content: start; }
  main { max-width: var(--reading-width); margin: auto; padding: var(--space-3) var(--edge) var(--space-7); }
  .staff :global(p), .staff :global(h1) { margin: 0; white-space: pre-line; }
  .staff :global(h1) { font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display); }
  .unseen { position: absolute; width: var(--thin-line); height: var(--thin-line); overflow: hidden; clip-path: inset(50%); }
  .staff :global([role=status]:focus) { outline: none; }
  .staff :global(small) { font-size: var(--text-sm); color: var(--sage); }
  .staff :global(.tile .quiet) { background: var(--felt); }
  @media (min-width: 48rem) {
    .split { max-width: var(--game-width); grid-template-columns: minmax(0, 5fr) minmax(18rem, 3fr); align-items: start; }
    /* One taller than the screen stops once its last button shows, not at its top. */
    aside { position: sticky; top: min(var(--top-row-height) + var(--space-3), 100dvh - var(--side-height) - var(--space-3)); }
  }
  @media (min-width: 62.5rem) { .list :global(.where) { visibility: hidden; } .list :global([data-pad-back]) { display: none; } }
  @media (max-width: 37.5rem) { main { padding-inline: var(--space-3); } }
</style>
