<!-- The main menu (components.md section 2): Feed, Studio, Inbox (a dot, and its count read aloud) and You, as pictures.
     A bar at the bottom on tablets and upright phones; at the top left on landscape phones; a rail on the left on a computer (over a
     clip a flat glass bar at the top left). The lit place carries `aria-current`; the back triggers move along it
     (`data-pad-menubar`, owner 2026-12-06 00:34 UTC). Reference: Game Pass (the frame). -->
<script lang="ts">
  import Dot from "./Dot.svelte";
  import Icon from "./Icon.svelte";
  import Wordmark from "./Wordmark.svelte";
  import type { IconName } from "./icons.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  type Place = "feed" | "studio" | "inbox" | "you";

  let {
    current,
    inboxNew = 0,
    overClip = false,
    onpick,
    onsearch,
  }: {
    current?: Place;
    inboxNew?: number;
    overClip?: boolean;
    /** Answers with a promise when it opens a page, and the pressed place is lit until that has come. */
    onpick?: (place: Place, button: HTMLButtonElement) => unknown;
    onsearch?: () => void;
  } = $props();

  const places: { place: Place; icon: IconName }[] = [
    { place: "feed", icon: "home" },
    { place: "studio", icon: "plus" },
    { place: "inbox", icon: "bell" },
    { place: "you", icon: "you" },
  ];
  let asked = $state.raw<{ place: Place }>();
  function pick(place: Place, button: HTMLButtonElement) {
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
    place === "inbox" && inboxNew > 0 ? words.menu.inboxNew(inboxNew) : words.menu[place];
</script>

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
  {#each places as { place, icon }, at (place)}
    {#if at === 1}
      <button class="item search" type="button" aria-label={words.common.search} onclick={onsearch}>
        <Icon name="search" />
      </button>
    {/if}
    <button
      class="item"
      class:on={place === (asked?.place ?? current)}
      type="button"
      aria-label={named(place)}
      aria-current={place === current ? "page" : undefined}
      onclick={event => pick(place, event.currentTarget)}
    >
      <Icon name={icon} />
      {#if place === "inbox" && inboxNew > 0}<span class="dot"><Dot kind="inbox" /></span>{/if}
    </button>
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
  :global(:root:not([data-cards], :has(dialog[open]))) .solid {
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
    cursor: pointer;
  }
  .on {
    background: var(--menu-on);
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
    .rk-glass .item {
      min-width: var(--target-small);
    }
    .item {
      min-width: var(--target);
      min-height: var(--target-small);
    }
  }
  /* On a computer: over a clip, one glass bar lying flat at the top left, with Ruken first and Search left to the page
     (feed); on a solid page, bare pictures down the left edge with Ruken on top and Search among them (profile). Ruken
     leads to the front page and takes the room of a button. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .menu {
      left: var(--feed-top);
      top: calc(var(--feed-top) + var(--window-top));
      bottom: auto;
      transform: none;
      display: flex;
      align-items: center;
      border-radius: var(--menu-radius);
    }
    .mark {
      display: grid;
      place-items: center;
      min-width: var(--menu-item);
      min-height: var(--target);
      border-radius: var(--menu-item-radius);
      color: inherit;
      text-decoration: none;
    }
    .rk-glass {
      flex-direction: row;
      gap: var(--space-1);
      padding: var(--space-2);
    }
    /* Under 71rem the feed's tabs, in the middle, leave the bar no more room than this. */
    .rk-glass .mark {
      min-width: var(--target-small);
    }
    .rk-glass .item {
      min-width: var(--menu-item);
      min-height: var(--target);
    }
    .solid {
      flex-direction: column;
      gap: var(--space-3);
      width: var(--rail-width);
      padding: 0;
      background: none;
    }
    .solid .mark {
      margin-bottom: var(--space-3);
    }
    .solid .search {
      display: grid;
    }
    .solid .item {
      min-width: var(--menu-item);
      min-height: var(--menu-item);
    }
    .solid .on {
      background: var(--felt-raised);
    }
  }
  @media (min-width: 71rem) and (min-height: 37.5rem) {
    .rk-glass .mark {
      min-width: var(--menu-item);
    }
  }
</style>
