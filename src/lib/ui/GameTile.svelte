<!-- A game in a grid (components.md section 6): its clip or picture, its name over the foot, the maker under it where
     the grid needs it, and a mark at the top (New, Playtest, Live). Feed search, profile grid, More like this, game
     library. Upright on a profile, wide in a row of more games.
     With nowhere to go and nothing to press it is a plain box, for a game that isn't out yet: its words sit under it. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    name,
    href,
    maker,
    mark,
    line,
    kinds,
    shape = "wide",
    picture,
    onclick,
  }: {
    name: string;
    href?: string;
    maker?: string;
    mark?: { kind: "new" | "playtest" | "live" | "soon"; word: string };
    /** On a plain box: what you do in the game, and what kind it is. */
    line?: string;
    kinds?: string;
    shape?: "wide" | "tall";
    picture?: Snippet;
    onclick?: () => void;
  } = $props();
</script>

{#snippet tile()}
  <span class="pic">{@render picture?.()}</span>
  {#if mark}<span class="mark {mark.kind}">{mark.word}</span>{/if}
  <span class="words">
    <b>{name}</b>{#if maker}<span>{maker}</span>{/if}
  </span>
{/snippet}
{#if href}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The caller supplies the full game address. -->
  <a class="game {shape}" {href} data-state={mark?.kind ?? "rest"}>{@render tile()}</a>
{:else if onclick}
  <button type="button" class="game {shape}" data-state={mark?.kind ?? "rest"} {onclick}>{@render tile()}</button>
{:else}
  <div class="still {shape}" data-state={mark?.kind ?? "rest"}>
    <span class="pic">{@render picture?.()}</span>
    <b>{name}</b>
    {#if line}<span>{line}</span>{/if}
    <span class="about">
      {#if mark}<span class="mark">{mark.word}</span>{/if}{#if kinds}<small>{kinds}</small>{/if}
    </span>
  </div>
{/if}

<style>
  .game {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt-deep);
    color: var(--chalk);
    text-align: left;
    cursor: pointer;
  }
  /* Search links show the text below the picture (Instagram Reels). */
  a.game {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    aspect-ratio: auto;
    overflow: visible;
    background: none;
    text-decoration: none;
  }
  a.game::after {
    display: none;
  }
  a.game .pic {
    position: relative;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    border-radius: var(--radius-field);
    background: var(--felt-deep);
  }
  a.game.tall .pic {
    aspect-ratio: 3 / 4;
  }
  a.game .words {
    position: static;
    gap: var(--space-1);
    min-width: 0;
    text-shadow: none;
  }
  a.game .words span {
    font-size: var(--text-sm);
  }
  a.game .words > * {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  /* Who made it, or how a clip of yours is doing, which has more to say than two lines hold in some languages. */
  a.game .words > span {
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  .tall {
    aspect-ratio: 3 / 4;
  }
  .still {
    display: grid;
    align-content: start;
    gap: var(--space-1);
    width: 100%;
    color: var(--chalk);
    font: var(--weight-text) var(--text-sm) / var(--line-text) var(--font-text);
  }
  .still .pic {
    position: relative;
    aspect-ratio: 16 / 9;
    margin-bottom: var(--space-2);
    overflow: hidden;
    border-radius: var(--radius-tile);
    background: var(--felt-deep);
  }
  .still.tall {
    aspect-ratio: auto;
  }
  .still.tall .pic {
    aspect-ratio: 3 / 4;
  }
  .still b {
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display);
  }
  .about {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-top: var(--space-1);
  }
  .still .mark {
    position: static;
  }
  small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .pic {
    position: absolute;
    inset: 0;
    display: block;
  }
  .pic :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .game .pic :global(> *) {
    transition: scale var(--move-card) var(--move-ease);
  }
  @media (hover: hover) {
    .game:hover .pic :global(> *) {
      scale: var(--hover-picture);
    }
  }
  .game::after {
    content: "";
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 55%;
    background: linear-gradient(transparent, var(--dim));
  }
  .mark {
    position: absolute;
    top: var(--space-2);
    left: var(--space-2);
    z-index: 1;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--felt-raised);
    font: var(--weight-strong) var(--text-xs) / 1.2 var(--font-text);
  }
  .live {
    background: var(--pip);
  }
  .playtest {
    background: var(--felt);
  }
  .words {
    position: absolute;
    right: var(--space-3);
    bottom: var(--space-2);
    left: var(--space-3);
    z-index: 1;
    display: grid;
    text-shadow: var(--glass-ink);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .words span {
    font-weight: var(--weight-text);
    font-size: var(--text-xs);
    color: var(--sage);
  }
</style>
