<!-- A game in a grid (components.md section 6): its clip or picture, its name over the foot, the maker under it where
     the grid needs it, and a mark at the top (New, Playtest, Live). Feed search, profile grid, More like this, game
     library. Upright on a profile, wide in a row of more games. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    name,
    maker,
    mark,
    shape = "wide",
    picture,
    onclick,
  }: {
    name: string;
    maker?: string;
    mark?: { kind: "new" | "playtest" | "live"; word: string };
    shape?: "wide" | "tall";
    picture?: Snippet;
    onclick?: () => void;
  } = $props();
</script>

<button type="button" class="game {shape}" data-state={mark?.kind ?? "rest"} {onclick}>
  <span class="pic">{@render picture?.()}</span>
  {#if mark}<span class="mark {mark.kind}">{mark.word}</span>{/if}
  <span class="words"><b>{name}</b>{#if maker}<span>{maker}</span>{/if}</span>
</button>

<style>
  .game { position: relative; display: block; width: 100%; aspect-ratio: 16 / 9; padding: 0; overflow: hidden; border: 0; border-radius: var(--radius-field); background: var(--felt-deep); color: var(--chalk); text-align: left; cursor: pointer; }
  .tall { aspect-ratio: 3 / 4; }
  .pic { position: absolute; inset: 0; display: block; }
  .pic :global(> *) { width: 100%; height: 100%; object-fit: cover; }
  .game::after { content: ""; position: absolute; right: 0; bottom: 0; left: 0; height: 55%; background: linear-gradient(transparent, var(--dim)); }
  .mark { position: absolute; top: var(--space-2); left: var(--space-2); z-index: 1; padding: var(--space-1) var(--space-2); border-radius: var(--radius-chip); background: var(--felt-raised); font: var(--weight-strong) var(--text-xs) / 1.2 var(--font-text); }
  .live { background: var(--pip); }
  .playtest { background: var(--felt); }
  .words { position: absolute; right: var(--space-3); bottom: var(--space-2); left: var(--space-3); z-index: 1; display: grid; text-shadow: var(--glass-ink); font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); }
  .words span { font-weight: var(--weight-text); font-size: var(--text-xs); color: var(--sage); }
</style>
