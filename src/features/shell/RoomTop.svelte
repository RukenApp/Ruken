<!-- The top row of a studio, money or creator page (studio.html .top): Back as a link to the page above, that page's name
     beside it, the page's own buttons, then Gamepad help and Language. A page that draws it leaves out the frame's own
     row (`topRow: "own"`), so its load needs no words and only these pages fetch this. -->
<script lang="ts">
  import { getContext, type Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import GamepadHelpButton from "../../lib/ui/GamepadHelpButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import { FRAME, type FrameContext } from "./connection.ts";

  let {
    href,
    before = "",
    label = "",
    say,
    onback,
    reload = false,
    inert = false,
    clear = false,
    buttons,
  }: {
    /** The page Back leads to. Without one, and without `onback`, the row only names where the person is. */
    href?: string;
    label?: string;
    /** What the page above is part of. An upright phone leaves it out, so the name itself always fits. */
    before?: string;
    /** What a screen reader says for Back, where the name beside it isn't enough. */
    say?: string;
    /** Back as a button, for a page that has something to do first. */
    onback?: () => void;
    reload?: boolean;
    inert?: boolean;
    /** A picture lies behind the page, so the row shows it until the page moves under it. */
    clear?: boolean;
    buttons?: Snippet;
  } = $props();
  const frame = getContext<FrameContext | undefined>(FRAME);
</script>

<header class="top" class:clear data-room-top data-state={href || onback ? "back" : "named"} {inert}>
  {#if href}
    <a
      href={resolve(href as "/make")}
      aria-label={say ?? (before ? before + " · " + label : undefined)}
      data-sveltekit-reload={reload || undefined}
    >
      <span class="mark"><Icon name="back" /></span><span class="where">
        {#if before}<span class="before">{before + " · "}</span>{/if}{label}
      </span>
    </a>
  {:else}
    {#if onback}<IconButton icon="back" label={say ?? label} onclick={onback} />{/if}
    <span class="where">{label}</span>
  {/if}
  <span class="end">
    {@render buttons?.()}<GamepadHelpButton /><LanguageButton onclick={() => frame?.language()} />
  </span>
</header>

<style>
  .top {
    --top-width: 100%;
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--edge);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  /* Where the browser can't follow the page's scroll, or the person wants no movement, the row keeps its colour. */
  @supports (animation-timeline: scroll()) {
    @media (prefers-reduced-motion: no-preference) {
      .top.clear {
        animation: fill linear both;
        animation-timeline: scroll();
        animation-range: 0 var(--space-6);
      }
    }
  }
  @keyframes fill {
    from {
      background-color: transparent;
    }
  }
  a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    min-height: var(--target);
    color: inherit;
    text-decoration: none;
    border-radius: var(--radius-button);
  }
  .mark {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target);
    height: var(--target);
    border-radius: var(--radius-round);
    background: var(--felt-raised);
    transition: transform var(--move-press) var(--move-ease);
  }
  a:active .mark {
    transform: scale(var(--press-scale));
  }
  .where {
    min-width: 0;
    overflow: hidden;
    color: var(--sage);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* The page's name is longer in most languages, so it may take two lines. */
  .where:not(:lang(en)) {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    font-size: var(--text-sm);
    white-space: normal;
  }
  a:hover .where {
    color: var(--chalk);
  }
  .end {
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--space-2);
    margin-left: auto;
  }
  .end > :global(:is(a, .button.plain)) {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    min-width: var(--target-small);
    padding: 0 var(--space-2);
    color: var(--pay-light);
    text-decoration: none;
    white-space: nowrap;
  }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .top {
      gap: var(--space-2);
      padding-inline: var(--space-3);
    }
    .before {
      display: none;
    }
    /* Longer words beside the page's name take two lines, so the name keeps its room. */
    .end:not(:lang(en)) > :global(:is(a, .button.plain)) {
      max-width: 8.5rem;
      padding-inline: var(--space-1);
      font-size: var(--text-sm);
      line-height: var(--line-tight);
      text-align: center;
      white-space: normal;
    }
  }
  /* On a tablet the row starts where the page's own column does. */
  @media (min-width: 37.5625rem) and (max-width: 68.6875rem) and (orientation: portrait) {
    .top {
      padding-inline: max(var(--edge), (100% - var(--room-width-tablet)) / 2);
    }
  }
  /* The smaller size goes on what is in the row: the frame works out the menu's width from the row's own. */
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .top {
      padding: var(--space-2) var(--space-3);
    }
    .top > :global(*) {
      --target: var(--target-small);
    }
  }
</style>
