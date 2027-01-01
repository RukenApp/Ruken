<!-- The main menu (components.md section 2): Feed, Studio, Inbox (a dot, and its count read aloud) and You, as pictures.
     A bar at the bottom on tablets and upright phones; at the top left on landscape phones; a rail down the left on a computer. Each
     stands in the same spot over a clip (glass) and on a solid page. The lit place carries `aria-current`; the back triggers move along it
     (`data-pad-menubar`, owner 2026-12-06 00:34 UTC). Reference: Game Pass (the frame). -->
<script lang="ts">
  import Dot from "./Dot.svelte";
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import Wordmark from "./Wordmark.svelte";
  import type { IconName } from "./icons.ts";
  import { plainPress } from "./plain-press.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  type Place = "feed" | "studio" | "inbox" | "you";

  let {
    current,
    inboxNew = 0,
    overClip = false,
    using,
    onpick,
    onsearch,
  }: {
    /** Search is lit here too, but has a press of its own. */
    current?: Place | "search";
    inboxNew?: number;
    overClip?: boolean;
    /** The studio they use Ruken as, which stands in the place of You on every page. */
    using?: { name: string; photo: string | null } | null;
    /** Answers with a promise when it opens a page, and the pressed place is lit until that has come. */
    onpick?: (place: Place, button: HTMLElement) => unknown;
    onsearch?: () => void;
  } = $props();

  const places: { place: Place; icon: IconName; href: string }[] = [
    { place: "feed", icon: "home", href: "/feed" },
    { place: "studio", icon: "plus", href: "/studio" },
    { place: "inbox", icon: "bell", href: "/inbox" },
    { place: "you", icon: "you", href: "/me" },
  ];
  let asked = $state.raw<{ place: Place }>();
  function pick(place: Place, button: HTMLElement) {
    const answer = onpick?.(place, button);
    if (!(answer instanceof Promise)) return;
    const mine = (asked = { place });
    // One that fails stays unanswered, so OnTheWay.svelte hears of it.
    void answer.finally(() => {
      if (asked === mine) asked = undefined;
    });
  }
  // Another page opened first.
  $effect(() => {
    void current;
    asked = undefined;
  });
  const named = (place: Place) =>
    place === "inbox" && inboxNew > 0
      ? words.menu.inboxNew(inboxNew)
      : place === "you" && using
        ? `${words.menu.you}: ${using.name}`
        : words.menu[place];
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- The menu's own four places. -->
<nav
  class="menu"
  class:rk-glass={overClip}
  class:solid={!overClip}
  aria-label={words.menu.label}
  data-pad-menubar=""
  data-state={current ?? "none"}
>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- `home` lets a member past the front page's way to the feed. -->
  <a class="mark" href="/?home"><Wordmark short {overClip} /></a>
  {#each places as { place, icon, href }, at (place)}
    {#if at === 1}
      <button
        class="item search"
        class:on={current === "search"}
        type="button"
        aria-label={words.common.search}
        aria-current={current === "search" ? "page" : undefined}
        onclick={onsearch}
      >
        <Icon name="search" />
      </button>
    {/if}
    <a
      class="item"
      class:on={place === (asked?.place ?? current)}
      {href}
      aria-label={named(place)}
      aria-current={place === current ? "page" : undefined}
      onclick={plainPress(event => pick(place, event.currentTarget))}
    >
      {#if place === "you" && using}
        <span class="as" aria-hidden="true">
          <Face size="small" name={using.name} src={using.photo ?? undefined} /><span>{using.name}</span>
        </span>
      {:else}<Icon name={icon} />{/if}
      {#if place === "inbox" && inboxNew > 0}<span class="dot"><Dot kind="inbox" /></span>{/if}
    </a>
  {/each}
</nav>

<style>
  .menu {
    position: fixed;
    z-index: var(--layer-menu);
    left: 50%;
    bottom: var(--menu-gap);
    transform: translateX(-50%);
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-1);
    padding: var(--space-2);
    border-radius: var(--menu-radius);
  }
  .solid {
    background: var(--felt-raised);
  }
  /* It stays while the pages change behind it (moves.css). A named part is drawn over everything else, so with a card over
     the page it goes with the page. */
  :global(:root:not([data-cards], :has(dialog:is([open], [data-arrives="drawn"])))) .menu {
    view-transition-name: menu;
  }
  .item {
    position: relative;
    display: grid;
    place-items: center;
    min-width: var(--menu-item-wide);
    min-height: var(--menu-item);
    border: 0;
    border-radius: var(--menu-item-radius);
    background: none;
    color: var(--chalk);
    text-decoration: none;
    cursor: pointer;
  }
  .on {
    background: var(--menu-on);
  }
  .as {
    --face-small: calc(var(--space-6) + var(--space-1));
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    max-width: var(--menu-item-narrow);
    font: var(--weight-strong) var(--text-xs) / var(--line-tight) var(--font-text);
  }
  .as > span:last-child {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dot {
    position: absolute;
    top: var(--space-3);
    right: calc(50% - var(--space-5));
  }
  .mark,
  .search {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem), (max-height: 45rem) {
    .menu {
      bottom: var(--space-3);
    }
    .item {
      min-width: var(--menu-item-narrow);
      min-height: var(--target);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait) and (max-height: 36rem) {
    .menu {
      bottom: var(--space-2);
    }
    .item {
      min-height: var(--target-small);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .menu {
      left: var(--feed-edge);
      top: calc(var(--feed-top) + var(--window-top));
      bottom: auto;
      transform: none;
      padding: var(--space-1);
    }
    .item {
      min-width: var(--target-small);
      min-height: var(--target-small);
    }
    /* Back stands right beside it, so there is room for the studio's photo alone. */
    .as > span:last-child {
      display: none;
    }
  }
  /* On a computer: one column down the left edge, with Ruken on top and Search among the places. It stands in the same spot on
     every page, so nothing moves when the page changes (owner, 2026-12-31): over a clip it is glass, on a solid page bare
     pictures. Ruken leads to the front page and takes the room of a button. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .menu {
      left: var(--feed-top);
      top: calc(var(--feed-top) + var(--window-top));
      bottom: auto;
      transform: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-3);
    }
    .mark {
      display: grid;
      place-items: center;
      min-width: var(--menu-item);
      min-height: var(--target);
      margin-bottom: var(--space-3);
      border-radius: var(--menu-item-radius);
      color: inherit;
      text-decoration: none;
    }
    .search {
      display: grid;
    }
    .item {
      min-width: var(--menu-item);
      min-height: var(--menu-item);
    }
    /* No wider than the other places, so the column stays put when they switch to a studio. */
    .as {
      max-width: var(--menu-item);
    }
    .solid {
      background: none;
    }
    .solid .on {
      background: var(--felt-raised);
    }
  }
</style>
