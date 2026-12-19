<!-- Xbox Game Pass game header, with the Reels trailer. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { cssTimeMs } from "../../lib/ui/css-time.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import MediaStrip from "../../lib/ui/MediaStrip.svelte";
  import MediaViewer from "../../lib/ui/MediaViewer.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { GamePage } from "./page.ts";

  let { game, notes, badge, soon, picked, onplay, onshare, ontag, moving, paused }: {
    notes?: Snippet<[() => void]>; badge?: boolean; soon?: boolean; picked?: boolean;
    game: GamePage; onplay: () => void; onshare: () => void; ontag: (tag: string) => void;
    moving: boolean; paused: boolean;
  } = $props();
  const words = getWords(), w = words.gamePage;
  const format = makeFormat({ language: words.locale, timeZone: "America/Chicago" });
  let viewing = $state(false), at = $state(0);
  let box: HTMLDivElement | undefined = $state();
  export async function grow() {
    if (!box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { left, top, width, height } = box.getBoundingClientRect();
    const style = getComputedStyle(box);
    const animation = box.animate([
      { transform: "none" },
      { transform: `translate(${-left}px, ${-top}px) scale(${innerWidth / width}, ${innerHeight / height})` },
    ], { duration: cssTimeMs(style.getPropertyValue("--move-card")), easing: style.getPropertyValue("--move-ease"), fill: "forwards" });
    await animation.finished;
  }
  const trailer = $derived(game.media.find(item => item.kind === "video"));
  // Estimate transfer at 10 Mbit/s until Play has measured this connection.
  const seconds = $derived(Math.max(1, Math.ceil(game.bytes / 1250000)));
</script>
{#if game.media.length}
  <section class="gallery" aria-label={w.media}>
    <div bind:this={box} data-moving={moving ? "yes" : "no"}>
      {#if trailer}
        <ClipPlayer framed fixedWide solidSound loop onclip={() => { at = 0; viewing = true; }} active={!viewing && !paused}
          wide={trailer.src} poster={trailer.poster} label={game.name} />
      {:else if game.media[0]}<img src={game.media[0].src} alt={game.media[0].label} />{/if}
    </div>
    <MediaStrip items={game.media} picked={at} onpick={(i) => { at = i; viewing = true; }}>
      {#snippet still(item, i)}<img src={game.media[i]?.poster} alt={item.label} />{/snippet}
    </MediaStrip>
    <MediaViewer items={game.media} bind:open={viewing} bind:at {onshare}>
      {#snippet still(item)}<img src={item.poster} alt={item.label} />{/snippet}
    </MediaViewer>
  </section>
{/if}
<section class="heading" class:full={!game.media.length}>
  <h1>{game.name}{#if badge} <span class="badge" role="img" aria-label={words.playtest.badge} title={words.playtest.badge}><Icon name="pad" /></span>{/if}</h1>
  <strong>{game.maker}</strong>
  <div class="tags">
    <b>{w.ages[game.age]}</b>
    {#if game.tags.length}
      <Chips chips={game.tags.map(value => ({ value, label: value }))} value={[]} label={w.tags} onpick={ontag} />
    {/if}
  </div>
  <div class="numbers">
    <div>{w.reviews}<strong>{w.dash}</strong></div>
    {#if game.week !== null}<div>{w.week}<strong>{typeof game.week === "number" ? format.number(game.week) : game.week}</strong></div>{/if}
    <div>{w.out}<strong>{game.released ? format.date(game.released) : w.dash}</strong></div>
    <div>{w.ready}<strong>{w.seconds(seconds)}</strong></div>
  </div>
  <div class="actions">
    {#if soon && game.released}
      <strong>{pickMakerWords(words.locale).playtestNotes.soon(format.release(game.released).day)}</strong>
    {:else if !picked}
      <PlayButton onclick={onplay} />
    {/if}
    <Button variant="plain" onclick={onshare}><Icon name="share" />{words.common.share}</Button>
  </div>
  {#if notes}<div class="notes">{@render notes(onplay)}</div>{/if}
</section>
<style>
  .badge { display: inline-flex; vertical-align: middle; color: var(--pg-accent); --icon: var(--space-6); }
  .actions strong { align-self: center; }
  section { min-width: 0; display: grid; gap: var(--space-3); padding: var(--space-5); border-radius: var(--radius-tile); background: var(--pg-card); }
  [data-moving] { transform-origin: top left; }
  [data-moving="yes"] { position: relative; z-index: var(--layer-dim); }
  .gallery { padding: var(--space-2); gap: var(--space-1); align-self: start; grid-template-columns: minmax(0, 1fr); }
  img { width: 100%; display: block; }
  .heading { align-content: start; grid-template-columns: minmax(0, 1fr); }
  .full { grid-column: 1 / -1; }
  h1 { font: var(--pg-title-weight) var(--title-lg)/1.05 var(--pg-font); margin: 0; }
  .tags, .actions { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
  .tags b, .tags :global(.rk-chip), .actions :global(.button) { background: var(--pg-bg); }
  .tags b { padding: var(--space-2) var(--space-3); border-radius: var(--radius-chip); }
  .actions { align-items: stretch; }
  .actions :global(.play) { flex: 1; }
  .numbers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
  .numbers div { display: grid; align-content: start; gap: var(--space-1); background: var(--pg-bg); padding: var(--space-3); border-radius: var(--radius-field); color: var(--pg-soft); font-size: var(--text-sm); }
  .numbers div:first-child:nth-last-child(3) { grid-column: 1 / -1; }
  .numbers strong { color: var(--pg-text); font-size: var(--text-lg); }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    h1 { font-size: var(--title-md); }
    .heading { padding: var(--space-3); gap: var(--space-2); }
    .actions, .notes { order: -1; }
    h1, .heading > strong { order: -2; }
    .actions :global(.play) { min-height: var(--target); padding-inline: var(--space-4); }
    .numbers div { padding: var(--space-2); }
  }
</style>
