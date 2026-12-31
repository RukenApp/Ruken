<!-- What only you see on your own page: the games you were playing, then your rows (profile.html#mine). Netflix's Continue watching. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import PrivateLine from "./PrivateLine.svelte";
  import YourStudios from "./YourStudios.svelte";
  import { visit as navigate, words, type Home } from "./controls.svelte.ts";

  let {
    load,
    recent,
    count,
    maker,
    owned,
    studios,
    visit = navigate,
  }: Home & { visit?: (path: string) => void } = $props();
  const w = words(),
    { locale } = getWords(),
    settings = pickSettingsWords(locale),
    { own } = pickStoreWords(locale);
</script>

<section data-you="home" data-state={load ?? (count ? "ready" : "empty")}>
  <PrivateLine />
  {#if studios?.length || (studios === null && !load)}<YourStudios {studios} />{/if}
  {#if load === "loading"}
    <Skeleton />
  {:else if load === "failed"}
    <FailedState
      onretry={() => {
        load = "loading";
        location.reload();
      }}
    />
  {:else}
    {#if recent.length}
      <h2>{w.keep}</h2>
      <div class="games">
        {#each recent.slice(0, 2) as game (game.slug)}
          <a href={resolve("/play/[slug]", { slug: game.slug! })}>
            {#if game.poster}<img src={game.poster} alt="" />{/if}
            <span class="bar">
              <span><b>{game.name}</b><small>{w.played(w.duration(game.seconds))}</small></span>
              <i><Icon name="play" size="small" filled /></i>
            </span>
          </a>
        {/each}
      </div>
    {:else}
      <p>{w.empty.played[1]}</p>
    {/if}
    <div>
      <Row title={w.library} value={w.games(count)} onclick={() => visit("/me/games")} />
      {#if owned && !hides("store")}
        <Row
          title={w.owned}
          value={owned.count === null ? undefined : owned.count ? own.count(owned.count) : own.none}
          onclick={() => visit("/me/owned")}
        />
      {/if}
      {#if !hides("taste")}<Row title={settings.feed} onclick={() => visit("/me/feed")} />{/if}
      {#if !hides("friends")}<Row title={w.lists.sent} onclick={() => visit("/me/sent")} />{/if}
      {#if maker}<Row title={w.mine} onclick={() => visit("/make")} />{/if}
    </div>
  {/if}
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  p {
    margin: 0;
  }
  .games {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  a {
    position: relative;
    display: block;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
    color: var(--chalk);
    text-decoration: none;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .bar {
    position: absolute;
    inset: auto var(--space-2) var(--space-2);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .bar > span {
    display: grid;
    gap: var(--space-1);
    flex: 1;
    min-width: 0;
  }
  b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  i {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target-small);
    height: var(--target-small);
    border-radius: var(--radius-chip);
    background: var(--pay);
  }
  /* Two tiles are narrow on a phone: the picture alone carries the press there. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    a {
      aspect-ratio: 1;
    }
    i {
      display: none;
    }
  }
</style>
