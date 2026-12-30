<!-- Instagram Reels on the Linktree page, profile.html#player.creator.tclips. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { localeOf } from "../../lib/words/format.ts";
  import type { FanClips } from "./ports.ts";

  let { fanClips, languages }: { fanClips: FanClips; languages?: readonly string[] } = $props();
  const words = getWords();
  const creators = $derived(pickCreatorsWords(languages ?? words.locale));
  const counts = $derived(new Intl.NumberFormat(localeOf({ language: creators.locale })));
</script>

<div class="clips" data-state={fanClips.own ? "own" : "public"}>
  {#if fanClips.own}
    <Row
      icon="lock"
      title={creators.profile.own.row}
      line={creators.profile.own.rowLine}
      href={resolve("/studio/creator")}
    />
  {/if}
  <div class="grid">
    {#if fanClips.canPost}
      <a class="add" href={resolve("/studio/creator/post")} data-state="post">
        <span><Icon name="camera" /></span>{creators.home.post}
      </a>
    {/if}
    {#each fanClips.clips as clip (clip.id)}
      {@const href =
        clip.state === null
          ? resolve("/c/[post=id]", { post: clip.id })
          : resolve("/studio/creator/clip/[post=id]", { post: clip.id })}
      {@const line =
        clip.state === null
          ? creators.clip.watched(counts.format(clip.watched), clip.watched)
          : creators.state[clip.state]}
      <div data-post={clip.state ?? "shown"}>
        <GameTile shape="tall" name={clip.name} maker={line} {href}>
          {#snippet picture()}
            {#if clip.poster}<img src={clip.poster} alt="" loading="lazy" />
            {:else}<span class="placeholder"><Icon name="camera" /></span>{/if}
          {/snippet}
        </GameTile>
      </div>
    {/each}
  </div>
</div>

<style>
  .clips {
    display: grid;
    gap: var(--space-4);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
  }
  @media (max-width: 37.5rem) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-2);
    }
  }
  .add,
  .placeholder {
    display: grid;
    place-content: center;
    justify-items: center;
  }
  .add {
    padding: var(--space-2);
    gap: var(--space-3);
    background: var(--pg-card);
    border-radius: var(--radius-field);
    text-align: center;
    color: var(--pg-text);
    font-weight: var(--weight-strong);
    text-decoration: none;
  }
  .add span {
    display: grid;
    place-items: center;
    width: var(--target-big);
    height: var(--target-big);
    border-radius: var(--radius-box);
    background: var(--pg-main);
    color: var(--chalk);
  }
  :global([data-themed="true"]) .add span {
    color: var(--pg-bg);
  }
  .clips :global(a.row) {
    color: var(--pg-text);
  }
  .clips :global(a.row .line) {
    color: var(--pg-soft);
  }
  .grid :global(a.game),
  .grid :global(a.game .words span) {
    color: var(--pg-text);
  }
  .grid:not(:lang(en)) :global(a.game .words span) {
    white-space: normal;
  }
  .placeholder {
    color: var(--chalk);
  }
</style>
