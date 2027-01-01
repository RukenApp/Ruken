<!-- Xbox Game Pass, game.html#ruken.fans. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Tile from "../../lib/ui/Tile.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { shortCount } from "../../lib/words/short.ts";
  import type { GameFans } from "./ports.ts";

  let {
    fans,
    visit,
    languages,
    poster,
  }: {
    fans: GameFans;
    visit: (path: string) => void;
    languages?: readonly string[];
    poster?: string;
  } = $props();
  const words = getWords();
  const creators = $derived(pickCreatorsWords(languages ?? words.locale));
  const { game: w, feed } = $derived(creators);
  const counts = $derived(shortCount(creators.locale));
  const state = $derived(!fans.on ? "off-maker" : fans.live?.length ? "live" : fans.clips.length ? "some" : "empty");
</script>

<div data-pad-column="" data-fans={state} data-state={state}>
  {#snippet actions()}
    {#if fans.mine}
      <div class="maker">
        <span>{fans.on ? w.mine[fans.kind] : w.mineOff[fans.kind]}</span>
        <a href={resolve("/make/[game]#in-feed", { game: fans.slug })}>{w.change}<Icon name="next" size="small" /></a>
      </div>
    {:else if fans.kind !== "streams"}
      <a class="post" href={resolve(`/studio/creator/post?game=${encodeURIComponent(fans.slug)}`)}>
        <Icon name="camera" /><span>{w.post}</span><Icon name="next" size="small" />
      </a>
    {/if}
  {/snippet}
  <Tile title={w.title[fans.kind]} actions={fans.mine || fans.kind !== "streams" ? actions : undefined}>
    {#if fans.on}
      {#if fans.live?.length || fans.clips.length}
        <div class="strip" data-pad-row="">
          {#each fans.live ?? [] as stream (stream.post)}
            {@const line =
              stream.watching === null
                ? creators.places[stream.place]
                : feed.watching(counts(stream.watching), stream.watching)}
            <GameTile
              name={stream.name}
              maker={line}
              mark={{ kind: "live", word: feed.live }}
              onclick={() => visit(resolve("/c/[post=id]", { post: stream.post }))}
            >
              {#snippet picture()}{#if poster}<img loading="lazy" src={poster} alt="" />{/if}{/snippet}
            </GameTile>
          {/each}
          {#each fans.clips as clip (clip.post)}
            <GameTile
              name={clip.name}
              maker={feed.fanClip}
              onclick={() => visit(resolve("/c/[post=id]", { post: clip.post }))}
            >
              {#snippet picture()}<img loading="lazy" src={clip.poster} alt="" />{/snippet}
            </GameTile>
          {/each}
        </div>
      {:else}
        <div class="empty">
          <b>{fans.kind === "streams" ? w.noStreams : w.none}</b>{#if !fans.mine && fans.kind !== "streams"}<span>
              {w.first}
            </span>{/if}
        </div>
      {/if}
    {/if}
  </Tile>
</div>

<style>
  .strip {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: calc((100% - 2 * var(--space-3)) / 3);
    overflow-x: auto;
    gap: var(--space-3);
    padding: var(--space-2);
    margin: calc(-1 * var(--space-2));
    scroll-snap-type: x proximity;
    scroll-padding-inline: var(--space-2);
  }
  .strip :global(.game) {
    scroll-snap-align: start;
    min-width: 0;
  }
  .strip :global(.game) {
    min-height: calc(2 * var(--target-big));
  }
  .strip :global(.game .mark.live) {
    color: var(--pg-bg);
    background: var(--pg-text);
  }
  .strip :global(.game .words) {
    background: var(--pg-bg);
    color: var(--pg-text);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    text-shadow: none;
  }
  .strip :global(.game .words span) {
    color: inherit;
  }
  .strip :global(.words > *) {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .empty {
    display: grid;
    gap: var(--space-1);
    justify-items: center;
    padding: var(--space-5);
  }
  .maker,
  a {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: space-between;
  }
  a {
    flex: none;
    min-height: var(--target);
    color: var(--pg-text);
    font-weight: var(--weight-strong);
    text-decoration: none;
  }
  .post {
    padding-inline: var(--space-4);
    background: var(--pg-bg);
    border-radius: var(--radius-field);
  }
  .post span {
    margin-right: auto;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .strip {
      grid-auto-columns: 72%;
    }
  }
</style>
