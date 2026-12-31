<!-- Game Pass launch action. -->
<script module lang="ts">
  /** `href`: the play address they came to join from, when it was one. */
  export type Game = { name: string; slug: string; href?: string } | null;
</script>

<script lang="ts">
  import { Button } from "bits-ui";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  let { game, onclick }: { game: Game; onclick?: (event: MouseEvent) => void } = $props();
  const w = pickJoiningWords(getWords().locale);
</script>

<Button.Root class="rk-launch" {onclick} data-pad-first="" href={game ? (game.href ?? "/play/" + game.slug) : "/feed"}>
  {#if game}<Icon name="play" filled />{w.play(game.name)}{:else}{w.feed}{/if}
</Button.Root>

<style>
  :global(.rk-launch) {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target-big);
    padding: var(--space-3) var(--space-6);
    background: var(--pay);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg)/1.2 var(--font-text);
    border-radius: var(--radius-button);
    text-decoration: none;
    overflow-wrap: anywhere;
  }
</style>
