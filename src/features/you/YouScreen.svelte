<!-- Linktree private rows and Xbox Game Pass recent games. -->
<script lang="ts">
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import PrivateLine from "./PrivateLine.svelte";
  import { visit as navigate, words } from "./controls.svelte.ts";

  let { load, recent, count, maker, owned, visit = navigate }: { load?: "loading" | "failed";
    recent: { name: string; slug: string | null; poster: string | null; seconds: number }[];
    count: number; maker: boolean;
    /** Null is no row: nobody can buy, and this person owns nothing. A null count is a row that says no number. */
    owned: { count: number | null } | null; visit?: (path: string) => void;
  } = $props();
  const w = words(), settings = getWords(), { own } = pickStoreWords(settings.locale);
</script>

<section data-you="home" data-state={load ?? (count ? "ready" : "empty")}>
  <header><h1>{w.title}</h1><IconButton icon="gear" label={settings.feed.settings} onclick={() => visit("/settings")} /></header>
  <PrivateLine />
  {#if load === "loading"}
    <Skeleton />
  {:else if load === "failed"}
    <FailedState onretry={() => { load = "loading"; location.reload(); }} />
  {:else}
    {#if recent.length}
      <h2>{w.keep}</h2>
      <div class="games">
        {#each recent as game (game.slug)}
          <GameTile name={game.name} href={"/play/" + game.slug} maker={w.played(w.duration(game.seconds))}>
            {#snippet picture()}
              {#if game.poster}<img src={game.poster} alt="" />{/if}
              <span>{w.resume}</span>
            {/snippet}
          </GameTile>
        {/each}
      </div>
    {:else}
      <p>{w.empty.played[1]}</p>
    {/if}
    <div class="rows">
      <Row title={w.library} value={w.games(count)} onclick={() => visit("/me/games")} />
      {#if owned}
        <Row title={w.owned} value={owned.count === null ? undefined : owned.count ? own.count(owned.count) : own.none} onclick={() => visit("/me/owned")} />
      {/if}
      <Row title={settings.settings.feed} onclick={() => visit("/me/feed")} />
      {#if maker}<Row title={w.mine} onclick={() => visit("/make")} />{/if}
    </div>
    <div class="links">
      {#each Object.entries(w.lists) as [key, title] (key)}
        <Row {title}
          onclick={() => visit("/me/" + key)} />
      {/each}
    </div>
  {/if}
</section>

<style>
  section { max-width: calc(2 * var(--card-width-upright)); margin: auto; display: grid; gap: var(--space-4); }
  header { display: flex; align-items: center; justify-content: space-between; }
  h1, h2 { margin: 0; font: var(--weight-text) var(--title-md) / var(--line-tight) var(--pg-font); }
  h2 { font-size: var(--title-sm); }
  .games, .links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
  .games span { position: absolute; inset: auto auto var(--space-2) var(--space-2); width: auto; height: auto; background: var(--pay); padding: var(--space-2) var(--space-3); border-radius: var(--radius-button); font-weight: var(--weight-strong); }
  .rows, .links { background: var(--felt-raised); border-radius: var(--radius-box); padding: var(--space-2); }
  @media (min-width: 37.5625rem) { .games { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
