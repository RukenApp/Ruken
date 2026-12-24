<!-- Instagram Reels private collections. -->
<script lang="ts">
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import PrivateLine from "./PrivateLine.svelte";
  import { visit, words } from "./controls.svelte.ts";

  let language = $state(false);
  const w = words();
  let { load, tab, games }: { load?: "loading" | "failed"; tab: keyof typeof w.lists; games: { name: string; slug: string; poster: string | null; friends: number; post?: string; creator?: string }[] } = $props();
  let limit = $state(12);
  const tabs = Object.entries(w.lists).map(([value, label]) => ({ value, label }));
</script>

<Card open onlanguage={() => language = true} look="solid" title={w.title} onclose={() => visit("/me")}>
  <section data-you="lists" data-tab={tab} data-state={load ?? (games.length ? "ready" : "empty")}>
    <PrivateLine />
    <Tabs manual {tabs} label={w.title} value={tab} onchange={next => visit("/me/" + next)} />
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
  </section>
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  section { display: grid; gap: var(--space-3); }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
  section :global(.rk-tab) { font-size: var(--text-sm); padding: 0; }
  section :global(.rk-tab svg) { display: none; }
</style>
