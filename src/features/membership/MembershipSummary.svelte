<!-- Xbox Game Pass order summary. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  import { gapIn } from "../../lib/words/together.ts";
  import GameWall, { type WallClip } from "./GameWall.svelte";
  let { clips }: { clips: WallClip[] } = $props();
  const { locale } = getWords(),
    w = pickJoiningWords(locale);
</script>

<aside data-state="monthly">
  <Tile title={w.summary}>
    <div><b>{w.plan}</b>{w.monthly}</div>
    <div class="total">{w.total}<strong>{w.zero}</strong></div>
    <p>{w.noCharge}</p>
  </Tile>
  <p><b>{w.beta}</b>{gapIn(locale)}{w.price}</p>
  <GameWall {clips} />
</aside>

<style>
  aside {
    display: grid;
    gap: var(--space-4);
  }
  div {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-2);
    align-items: center;
  }
  .total {
    border-top: var(--line) solid var(--wash);
    padding-top: var(--space-2);
  }
  strong {
    font: var(--weight-text) var(--title-md)/1 var(--font-display);
  }
  p {
    color: var(--sage);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    aside :global(.wall),
    aside > p,
    aside :global(.tile header) {
      display: none;
    }
    aside :global(.tile) {
      padding-block: var(--space-3);
    }
    aside :global(.tile .body) {
      gap: var(--space-1);
    }
    .total {
      border: 0;
      padding: 0;
    }
  }
</style>
