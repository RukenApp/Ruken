<!-- Xbox Game Pass membership confirmation. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  import GameLink, { type Game } from "./GameLink.svelte";
  import GameWall, { type WallClip } from "./GameWall.svelte";
  import JoinFrame from "./JoinFrame.svelte";

  let { clips, game, onlaunch }: { clips: WallClip[]; game: Game; onlaunch?: (event: MouseEvent) => void } = $props();
  const w = pickJoiningWords(getWords().locale);
</script>

<JoinFrame>
  <main data-join data-state="done">
    <GameWall {clips} />
    <span><Icon name="check" size="big" /></span>
    <h1>{w.done}</h1>
    <p>{w.all}</p>
    <GameLink {game} onclick={onlaunch} />
  </main>
</JoinFrame>

<style>
  main[data-join] {
    max-width: var(--card-width-tablet);
    min-height: 100dvh;
    place-content: center;
    justify-items: center;
    text-align: center;
  }
  main :global(.wall) {
    min-width: min(100vw - 2 * var(--edge), var(--card-width-tablet));
  }
  span {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--target-big);
    aspect-ratio: 1;
    margin-top: calc(-1 * var(--target));
    border-radius: var(--radius-round);
    color: var(--felt);
    background: var(--pay-light);
    box-shadow: 0 0 0 var(--space-2) var(--felt);
  }
  span:first-child {
    margin-top: 0;
  }
  p {
    color: var(--sage);
    font-size: var(--text-lg);
  }
  @media (max-height: 31.25rem) {
    main :global(.wall) {
      display: none;
    }
    span {
      margin: 0;
    }
  }
</style>
