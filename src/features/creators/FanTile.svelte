<!-- Xbox Game Pass, game.html#ruken.fans. Live streams will go before these clips. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Tile from "../../lib/ui/Tile.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import type { GameFans } from "./ports.ts";

  let { fans, visit }: { fans: GameFans; visit: (path: string) => void } = $props();
  const { game: w, feed } = pickCreatorsWords(getWords().locale);
  const state = $derived(!fans.on ? "off-maker" : fans.clips.length ? "some" : "empty");
</script>

<div data-fans={state} data-state={state}>
  <Tile title={w.title[fans.kind]}>
    {#if fans.on}
      {#if fans.clips.length}
        <div class="strip">
          {#each fans.clips as clip (clip.post)}
            <GameTile name={clip.name} maker={feed.fanClip} onclick={() => visit(resolve("/c/[post=id]", { post: clip.post }))}>
              {#snippet picture()}<img loading="lazy" src={clip.poster} alt="" />{/snippet}
            </GameTile>
          {/each}
        </div>
      {:else}
        <div class="empty"><b>{w.none}</b>{#if !fans.mine}<span>{w.first}</span>{/if}</div>
      {/if}
    {/if}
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
  </Tile>
</div>

<style>
  .strip { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 2 * var(--space-3)) / 3); overflow-x: auto; gap: var(--space-3); padding: var(--space-2); margin: calc(-1 * var(--space-2)); scroll-snap-type: x proximity; }
  .strip :global(.game) { scroll-snap-align: start; min-width: 0; }
  .strip :global(.words > *) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .empty { display: grid; gap: var(--space-1); justify-items: center; padding: var(--space-5); }
  .maker, a { display: flex; gap: var(--space-2); align-items: center; justify-content: space-between; }
  a { flex: none; min-height: var(--target); color: var(--pg-text); font-weight: var(--weight-strong); text-decoration: none; }
  .post { padding-inline: var(--space-4); background: var(--pg-bg); border-radius: var(--radius-field); }
  .post span { margin-right: auto; }
  @media (max-width: 37.5rem) and (orientation: portrait) { .strip { grid-auto-columns: 72%; } }
</style>
