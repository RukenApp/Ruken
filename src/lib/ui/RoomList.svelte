<!-- The staff portal's own left list (components.md section 2): Look up, the rooms with their counts, and who you are
     at the foot. From 1000 px wide it always shows; on phones and tablets it slides in from a Rooms button over a Dim.
     The page passes only the rooms this person's job can open. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { tick, untrack, type Snippet } from "svelte";
  import CountBadge from "./CountBadge.svelte";
  import Dim from "./Dim.svelte";
  import HintRow from "./HintRow.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import type { IconName } from "./icons.ts";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  let {
    rooms,
    current,
    who,
    foot,
    title = words.rooms.label,
    name = words.rooms.label,
    look = "rooms",
    head,
    more,
    opener,
    open = $bindable(false),
    onpick,
    onlookup,
  }: {
    /** A room with an address is a link. */
    /** `line` is a few words under the name, for a room that can't wait. */
    rooms: { id: string; label: string; count: number; line?: string; icon?: IconName; href?: string }[];
    current?: string;
    who?: { name: string; job: string };
    /** In place of `who`, for a page that opens something from there. */
    foot?: Snippet;
    /** What the list is called where it always shows. Slid in, it is called Rooms. */
    title?: string;
    /** The list's spoken name. */
    name?: string;
    /** `site`: the public pages' menu (public.html). Below 1000 px it opens under the page's own top row, whose button closes it. */
    look?: "rooms" | "site";
    /** In place of the title. */
    head?: Snippet;
    /** A last row that opens more links: under it, or beside the list where the list always shows. */
    more?: { label: string; open?: boolean; parts: { label: string; links: { label: string; href: string }[] }[] };
    /** The page's own Rooms button, which the focus goes back to; null until it is pressed. Without one the list draws its own. */
    opener?: HTMLElement | null;
    open?: boolean;
    onpick?: (id: string) => void;
    onlookup?: () => void;
  } = $props();

  let own: HTMLButtonElement | undefined = $state();
  let list: HTMLElement | undefined = $state();

  const close = async () => {
    if (!open) return;
    open = false;
    // Back to the Rooms button, where the person was, once it can take the focus again.
    await tick();
    giveFocus(opener ?? own);
  };
  const pick = (id: string) => {
    open = false;
    onpick?.(id);
  };

  // Opening on a phone or tablet moves the focus into the list, so keys and the gamepad carry on from there.
  $effect(() => {
    if (!open) return;
    // More opens first: a link inside it can't take the focus while it is shut.
    const parts = fold;
    if (within && parts) parts.open = true;
    if (list !== undefined && getComputedStyle(list).position === "fixed")
      (list.querySelector<HTMLElement>(".on") ?? list.querySelector<HTMLElement>(".room"))?.focus();
    // Shut again, so a tablet turned on its side doesn't find More standing over the page.
    return () => {
      if (parts) parts.open = false;
    };
  });

  let fold: HTMLDetailsElement | undefined = $state();
  let unfolded = $state(untrack(() => more?.open ?? false));
  // More stands open beside the list, over the page. Asked of the page itself, as `toggle` comes a moment after the press.
  const stands = () => !!fold?.open && !!list && getComputedStyle(list).position === "sticky";
  let beside = $state(false);
  const folds = () => {
    beside = stands();
  };
  function shut(refocus = false) {
    if (!fold || !stands()) return;
    const held = refocus && fold.contains(document.activeElement);
    fold.open = beside = false;
    if (held) fold.querySelector("summary")?.focus();
  }
  // The gamepad's Back presses More from inside it: the focus leaves before what holds it goes.
  function hold({ currentTarget }: MouseEvent & { currentTarget: HTMLElement }) {
    if (fold?.querySelector(".parts")?.contains(document.activeElement)) currentTarget.focus();
  }
  // What takes the focus never sits under it.
  function uncover({ target }: FocusEvent) {
    const panel = fold?.querySelector(".parts")?.getBoundingClientRect();
    if (!panel || !stands() || !(target instanceof Element) || fold?.contains(target)) return;
    const { left, right, top, bottom } = target.getBoundingClientRect();
    if (left < panel.right && right > panel.left && top < panel.bottom && bottom > panel.top) shut();
  }
  const lit = (href: string) => href === current;
  const within = $derived(
    more?.parts.some(({ links }) => links.some(({ href }) => lit(href) || current?.startsWith(href + "/"))),
  );
</script>

{#snippet inside(room: (typeof rooms)[number])}
  {#if room.icon}<Icon name={room.icon} size="small" />{/if}<span class="name">
    {room.label}{#if room.line}<small>{room.line}</small>{/if}
  </span><CountBadge count={room.count} />
{/snippet}

{#if opener === undefined}
  <button bind:this={own} class="opener" type="button" inert={open} aria-expanded={open} onclick={() => (open = true)}>
    <Icon name="rooms" size="small" />{words.rooms.open}
  </button>
{/if}
{#if open && look === "rooms"}<span class="phone-dim"><Dim onclick={close} /></span>{/if}
<!-- Escape, and the gamepad's Back (which offers Escape inside a part that holds the focus), close the list. -->
<svelte:window
  onkeydown={event => {
    if (event.key === "Escape") void close();
    if (event.key === "Escape") shut(true);
  }}
  onpointerdown={({ target }) => {
    if (!(target instanceof Node && fold?.contains(target))) shut();
  }}
/>
<svelte:document onfocusin={uncover} />
<nav
  bind:this={list}
  class="rooms"
  class:open
  class:site={look === "site"}
  aria-label={name}
  data-state={open ? "open" : "closed"}
  data-pad-menubar=""
  data-pad-column=""
  data-pad-scope={open ? "" : undefined}
>
  <div class="head">
    {#if head}{@render head()}{:else}<b class="title">{title}</b><b class="close">{words.rooms.open}</b><span
        class="close"
      >
        <IconButton icon="close" size="small" label={words.common.close} onclick={close} />
      </span>{/if}
  </div>
  {#if onlookup}<button class="room look" type="button" onclick={onlookup}>
      <Icon name="search" size="small" />{words.rooms.lookUp}
    </button>{/if}
  {#each rooms as room (room.id)}
    {@const said = {
      class: ["room", room.id === current && "on"],
      "aria-current": room.id === current ? ("page" as const) : undefined,
      "aria-label": [room.count > 0 ? words.rooms.withCount(room.label, room.count) : room.label, room.line]
        .filter(Boolean)
        .join(", "),
      onclick: () => pick(room.id),
    }}
    {#if room.href}
      <!-- eslint-disable svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
      <a href={room.href} {...said}>{@render inside(room)}</a>
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
    {:else}<button type="button" {...said}>{@render inside(room)}</button>{/if}
  {/each}
  {#if more}
    <details bind:this={fold} bind:open={unfolded} ontoggle={folds}>
      <summary class="room" data-pad-back={beside ? "" : undefined} onclick={hold}>
        <Icon name="more" size="small" filled /><span class="name">{more.label}</span><Icon name="next" size="small" />
      </summary>
      <div class="parts">
        <div>
          {#each more.parts as part (part.label)}
            <div role="group" aria-label={part.label}>
              <b aria-hidden="true">{part.label}</b>
              {#each part.links as { href, label } (href)}
                <!-- eslint-disable svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
                <a
                  {href}
                  class={["room", lit(href) && "on"]}
                  aria-current={lit(href) ? "page" : undefined}
                  onclick={() => {
                    shut();
                    pick(href);
                  }}
                >
                  {label}
                </a>
                <!-- eslint-enable svelte/no-navigation-without-resolve -->
              {/each}
            </div>
          {/each}
        </div>
      </div>
    </details>
  {/if}
  <div class="foot">
    {#if foot}{@render foot()}{:else if who}<p class="who"><b>{who.name}</b><span>{who.job}</span></p>{/if}
    {#if open}<HintRow />{/if}
  </div>
</nav>

<style>
  .opener {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-button);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  .rooms {
    position: fixed;
    z-index: var(--layer-card);
    top: 0;
    bottom: 0;
    left: 0;
    display: none;
    flex-direction: column;
    gap: var(--space-1) var(--space-2);
    width: min(var(--rooms-width), 100% - var(--space-7));
    padding: 0 var(--space-3) var(--space-3);
    overflow: auto;
    background: var(--felt);
  }
  .rooms.open {
    display: flex;
  }
  .title {
    display: none;
  }
  .head,
  .room {
    flex: none;
  }
  .head {
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--top-row-height);
    margin-bottom: var(--space-1);
    padding-left: var(--space-3);
    background: var(--felt);
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  .room {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .room :global(.icon) {
    color: var(--sage);
  }
  /* Two lines keep off the edges of the one that is picked. */
  .room:has(small) {
    padding-block: var(--space-2);
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .name small {
    display: block;
    color: var(--coral-light);
    font-size: var(--text-sm);
  }
  .look {
    background: var(--felt-raised);
    margin-bottom: var(--space-2);
  }
  .on {
    background: var(--felt-raised);
    box-shadow: inset var(--ring-width) 0 0 var(--pay-light);
  }
  .on :global(.icon) {
    color: var(--pay-light);
  }
  .foot {
    display: grid;
    margin-top: auto;
    gap: var(--space-2);
    padding-top: var(--space-2);
  }
  .who {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding: var(--space-3);
    font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text);
    color: var(--sage);
  }
  .who b {
    color: var(--chalk);
    font-weight: var(--weight-strong);
  }
  @media (max-width: 62.49rem) and (max-height: 31.25rem) {
    .rooms.open {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-content: start;
      width: min(var(--card-width-sideways), 100% - var(--space-7));
    }
    .head,
    .look,
    .foot {
      grid-column: 1 / -1;
    }
    .head {
      min-height: calc(var(--target) + var(--window-top));
    }
  }
  @media (min-width: 62.5rem) {
    .opener,
    .phone-dim,
    .close {
      display: none;
    }
    .title {
      display: block;
    }
    .rooms {
      position: sticky;
      display: flex;
      width: var(--rooms-width);
      height: 100vh;
      z-index: auto;
      border-right: var(--thin-line) solid var(--wash);
    }
  }

  details {
    flex: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .parts b {
    display: block;
    padding: 0 var(--space-3) var(--space-1);
    color: var(--sage);
    font: var(--weight-strong) var(--text-sm) / var(--line-text) var(--font-text);
  }
  .parts > div {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .site {
    gap: var(--space-1);
  }
  .site .room {
    padding-inline: var(--space-4);
    min-height: var(--target);
    border-radius: var(--radius-field);
    scroll-margin-block: var(--space-3);
  }
  .site .room:hover {
    background: var(--wash);
  }
  .site .room.on,
  .site [open] > .room {
    background: var(--felt-raised);
    box-shadow: none;
  }
  .site .room > :global(.icon:first-child) {
    color: var(--chalk);
  }
  .site .parts .room {
    padding-inline: var(--space-3);
    min-height: var(--target-small);
    font-size: var(--text-sm);
  }
  @media (max-width: 62.49rem) {
    /* Under the top row, as wide as the page. */
    .site {
      top: var(--site-row);
      padding: var(--space-3) var(--edge) var(--space-5);
      overscroll-behavior: contain;
    }
    .site.open {
      display: flex;
      width: 100%;
    }
    .site .head {
      display: none;
    }
    .site .foot {
      margin-top: var(--space-2);
    }
    .site summary > :global(.icon:last-child) {
      rotate: 90deg;
    }
    .site [open] > summary > :global(.icon:last-child) {
      rotate: -90deg;
    }
    .site .parts {
      padding: var(--space-2) 0;
    }
  }
  @media (min-width: 37.5625rem) and (max-width: 62.49rem) {
    .site {
      padding-top: var(--space-4);
    }
    .site .parts {
      padding-left: var(--space-7);
    }
  }
  @media (min-width: 62.5rem) {
    .site {
      padding: var(--space-6) var(--space-4) var(--space-4);
      border-color: var(--site-line);
    }
    .site .head {
      position: static;
      min-height: 0;
      padding: 0;
      margin-bottom: var(--space-4);
    }
    .site:has([open]) {
      z-index: var(--layer-card);
    }
    .site .parts {
      --at: min(14.4rem, 30vh);
      position: fixed;
      top: var(--at);
      left: calc(var(--rooms-width) - var(--space-2));
      width: var(--site-more);
      border-radius: var(--menu-radius);
      background: var(--felt-raised);
      box-shadow: var(--play-shadow);
    }
    /* This box scrolls, not the fixed one, so the gamepad moves across from the list. */
    .site .parts > div {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      max-height: calc(100vh - var(--at) - var(--space-4));
      padding: var(--space-5);
      overflow-y: auto;
    }
    .site .parts .room:is(:hover, .on) {
      background: var(--felt);
    }
  }
</style>
