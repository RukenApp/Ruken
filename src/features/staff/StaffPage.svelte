<!-- Xbox Game Pass tiles, arranged as in staff.html. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import GamepadKeyboard from "../../lib/ui/GamepadKeyboard.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import RoomsButton from "./RoomsButton.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { Room } from "./jobs.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { goBack } from "./views.ts";
  let {
    title,
    over,
    headed = false,
    tab,
    room,
    back,
    onback,
    phase,
    blocked = false,
    children,
    side,
    after,
  }: {
    onback?: () => void;
    blocked?: boolean;
    title: string;
    /** The name of the page above, for a page inside a room that draws no heading: the top row then says that, and the page's own name is over what is on it, in full. */ over?: string;
    /** The page draws its own heading, with the class `name`, in place of the room's name. */ headed?: boolean;
    /** What the tab says when the page has no room. */ tab?: string;
    room?: Room;
    /** Where Back goes when no staff page opened this one. */ back?: string;
    phase: string;
    children: Snippet;
    side?: Snippet;
    /** What can wait until after the side: under it on a phone, and under the first column where the side stands beside that. */ after?: Snippet;
  } = $props();
  let language = $state(false),
    sideHeight = $state(0);
  /** A room itself, and not a case in one. The room list beside it is the way back. */
  const list = $derived(!!room && (!back || back === "/staff/desk"));
  const words = pickStaffWords(getWords().locale);
  /** The top row names what Back leads to, as the page's own name is its heading. A case in a room draws its own heading, and the row names the room. */
  const row = $derived(over ?? (!list ? title : room === "desk" ? words.shell.title : words.rooms.desk));
  /** What the tab and a screen reader say. It stays in the browser's history, so it is the room and never whose case it is. */
  const staff = words.shell.title,
    said = $derived(tab ?? (title === staff ? staff : title + " - " + staff));
  /** WebKit doesn't always leave a control's scroll margin by itself. A press by hand moves nothing under the finger. */
  function clear({ target }: FocusEvent) {
    if (target instanceof Element && target.matches(":focus-visible") && !target.closest("dialog"))
      target.scrollIntoView({ block: "nearest" });
  }
</script>

<svelte:head><title>{said}</title></svelte:head>

<div class="staff rk-solid" data-plain data-staff-room={room} data-state={phase}>
  <div class="wrap" class:list class:wide={!!side} inert={blocked}>
    <TopRow title={row} onback={onback ?? (back ? () => goBack(back) : undefined)} onlanguage={() => (language = true)}>
      {#snippet buttons()}<RoomsButton />{/snippet}
    </TopRow>
  </div>
  {#if language}<LanguagePicker bind:open={language} />{/if}
  <main class:split={!!side} onfocusin={clear}>
    <div class="column" inert={blocked}>
      {#if (list || over) && !headed}<h1 class="name">{title}</h1>{/if}{@render children()}
    </div>
    {#if side}<aside class="column" bind:offsetHeight={sideHeight} style:--side-height={`${sideHeight / 16}rem`}>
        {@render side()}
      </aside>{/if}
    {#if after}<div class="column" inert={blocked}>{@render after()}</div>{/if}
  </main>
</div>
<GamepadKeyboard />

<style>
  .wrap {
    display: contents;
  }
  /* Its ends stand over the ends of two columns, which are only so wide (Frame.svelte). */
  .wide {
    --top-width: calc(var(--game-width) - 2 * var(--edge));
  }
  .staff {
    min-height: 100dvh;
    background: var(--felt);
    color: var(--chalk);
    overflow-wrap: anywhere;
    font: var(--weight-text) var(--text-md)/var(--line-text) var(--font-text);
  }
  main,
  .column {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
    align-content: start;
  }
  main {
    max-width: var(--reading-width);
    margin: auto;
    padding: var(--space-3) var(--edge) var(--space-7);
  }
  /* A control that keys or the gamepad reach stays clear of the top row. A browser leaves it under there, as "on the screen". */
  main :global(:is(button, a, input, textarea):not(dialog *)) {
    scroll-margin-top: calc(var(--top-row-height) + var(--space-2));
  }
  .staff :global(p),
  .staff :global(h1) {
    margin: 0;
    white-space: pre-line;
  }
  .staff :global(h1) {
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
  .staff :global(h1.name) {
    font-size: var(--title-room);
    text-wrap: balance;
  }
  .staff :global([role="status"]:focus) {
    outline: none;
  }
  .staff :global(small) {
    font-size: var(--text-sm);
    color: var(--sage);
  }
  .staff :global(:is(.tile .quiet, .tile .copy[data-state="rest"])) {
    background: var(--felt);
  }
  /* Every staff card with a list beside its button. The list fades out at its foot, so a person sees that more follows,
     and the last line has the same room under it. */
  :global(.card.beside .scrolls) {
    padding-bottom: var(--space-5);
    scroll-padding-bottom: var(--space-5);
    mask-image: linear-gradient(to top, transparent, var(--chalk) var(--space-5));
  }
  :global(.card.beside.typing .scrolls) {
    padding-bottom: var(--space-2);
    mask-image: none;
  }
  /* Where a card is narrow or low, its globe alone gives the title the rest of the first line. */
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    :global(body:has(.staff) .card.solid .top) {
      flex-wrap: nowrap;
    }
    :global(body:has(.staff) .card.solid .title) {
      order: 0;
      flex-basis: 0;
    }
    :global(body:has(.staff) .card.solid .top > .lang) {
      order: 1;
      width: var(--target);
      min-height: var(--target);
      padding: 0;
      border-radius: var(--radius-round);
    }
    :global(body:has(.staff) .card.solid .top > .lang .word) {
      display: none;
    }
    :global(body:has(.staff) .card.solid .top > .lang ~ .round) {
      order: 2;
    }
  }
  /* Wide enough that a warning and the gamepad's hints stay under Close and inside the card. */
  :global(.card.beside:has(.scrolls)) {
    --card-beside-actions: 18.75rem;
  }
  /* A sideways phone has room for a low box. Under a keyboard it has room for that box and the button beside it. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    :global(.card.beside textarea) {
      height: calc(var(--field-height) * 1.25);
      min-height: 0;
    }
    :global(.card.beside.typing textarea) {
      height: var(--field-height);
    }
    :global(.card.beside.typing :is(.hint, .under)) {
      display: none;
    }
    :global(.card.beside.typing[open]:has(.scrolls)) {
      display: grid;
      grid-template: "body actions" minmax(0, 1fr) / minmax(0, 1fr) auto;
      column-gap: var(--space-4);
    }
  }
  @media (min-width: 48rem) {
    .split {
      max-width: var(--game-width);
      grid-template-columns: minmax(0, 5fr) minmax(18rem, 3fr);
      align-items: start;
    }
    .split:has(> aside + .column) {
      grid-template-rows: auto 1fr;
    }
    aside:has(+ .column) {
      grid-area: 1 / 2 / span 2;
    }
    /* One taller than the screen stops once its last button shows, not at its top. */
    aside {
      position: sticky;
      top: min(var(--top-row-height) + var(--space-3), 100dvh - var(--side-height) - var(--space-3));
    }
  }
  @media (min-width: 62.5rem) {
    .list :global(.where) {
      visibility: hidden;
    }
    .list :global([data-pad-back]) {
      display: none;
    }
  }
  @media (max-width: 37.5rem) {
    main {
      padding-inline: var(--space-3);
    }
  }
</style>
