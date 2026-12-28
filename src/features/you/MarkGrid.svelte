<!-- One private list: the games in it, or what puts one there. Instagram's Saved. -->
<script lang="ts">
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import { visit, words, type Marked } from "./controls.svelte.ts";

  const w = words();
  let { load, tab, games }: { load?: "loading" | "failed"; tab: keyof typeof w.lists; games: Marked } = $props();
  let limit = $state(12);
</script>

{#if load === "loading"}
  <Skeleton />
{:else if load === "failed"}
  <FailedState onretry={() => { load = "loading"; location.reload(); }} />
{:else if games.length}
  <div class="grid">
    {#each games.slice(0, limit) as game (game.post ? "/c/" + game.post : game.slug)}
      <GameTile name={game.name} href={game.post ? "/c/" + game.post : "/g/" + game.slug} maker={game.creator ?? (game.friends ? w.friends(game.friends) : undefined)}>
        {#snippet picture()}{#if game.poster}<img src={game.poster} alt="" />{/if}{/snippet}
      </GameTile>
    {/each}
  </div>
  {#if limit < games.length}<LoadMore onmore={() => limit += 12} />{/if}
{:else}
  <EmptyState icon="games" title={w.empty[tab][0]} line={w.empty[tab][1]} action={w.find} onaction={() => visit("/feed")} />
{/if}

<style>
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
</style>
