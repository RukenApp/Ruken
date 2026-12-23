<!-- Xbox Game Pass game header, with the Reels trailer. -->
<script module lang="ts">
  type Phase = "rest" | "saving";
  export interface GameControls {
    handle?: string | null; own?: boolean; staff?: boolean;
    following?: boolean; updates?: boolean; wishlisted?: boolean; reposted?: boolean;
    followState?: Phase; updatesState?: Phase; wishlistState?: Phase; repostState?: Phase;
    onfollow?: () => void; onupdates?: () => void; onwishlist?: () => void; onrepost?: () => void;
    onshare?: () => void; now?: Date;
  }
</script>
<script lang="ts">
  import { pickSize, clipRate } from "../../lib/files/pick-size.ts";
  import { qualityInput } from "../../lib/files/video-quality.ts";
  import { page } from "$app/state";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import { onMount, type Snippet } from "svelte";
  import { cssTimeMs } from "../../lib/ui/css-time.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import MediaStrip from "../../lib/ui/MediaStrip.svelte";
  import MediaViewer from "../../lib/ui/MediaViewer.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { knownKbps, readyIn } from "./ready-in.ts";
  import type { GamePage } from "./page.ts";

  let { game, notes, badge, soon, picked, onplay, onshare, ontag, moving, paused,
    handle, own, staff, following, updates = false, wishlisted = false, reposted = false, now,
    followState, updatesState = "rest", wishlistState = "rest", repostState = "rest",
    onfollow, onupdates, onwishlist, onrepost }: GameControls & {
    notes?: Snippet<[() => void]>; badge?: boolean; soon?: boolean; picked?: boolean;
    game: GamePage; onplay: () => void; onshare: () => void; ontag: (tag: string) => void;
    moving: boolean; paused: boolean;
  } = $props();
  const words = getWords(), w = words.gamePage;
  const mean = $derived((page.data.reviews as { score: { mean: number | null } } | null)?.score.mean);
  const copy = pickGamePageWords(words.locale);
  const format = makeFormat({ language: words.locale, timeZone: "America/Chicago" });
  let local = $state(false);
  onMount(() => { local = true; });
  const release = $derived.by(() => {
    const at = game.released;
    if (!at) return;
    const remaining = at.getTime() - (now?.getTime() ?? 0);
    if (!soon) return wishlisted && now && remaining <= 0 && remaining > -7 * 86400000 ? copy.outNow : undefined;
    if (!local) return "\u00a0";
    const day = new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long" });
    const time = new Intl.DateTimeFormat(words.locale, {
      hour: "numeric", minute: at.getMinutes() ? "2-digit" : undefined, timeZoneName: "short",
    }).format(at);
    if (!now || at.toDateString() !== now.toDateString()) return copy.comesOut(day.format(at), time);
    const minutes = Math.max(1, Math.ceil(remaining / 60000));
    return copy.today(time, Math.floor(minutes / 60), minutes % 60);
  });

  // The shared PlayButton has no pressed prop. Only its wishlist variants are toggles.
  function wishlistPressed(row: HTMLElement) {
    $effect(() => {
      row.querySelector("button")?.setAttribute("aria-pressed", String(wishlisted));
    });
  }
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
  const showPlay = $derived(!picked && (!soon || own || staff));
  const reportedMbps = () => (navigator as Navigator & { connection?: { downlink?: number } }).connection?.downlink;
  // Keep the server address through hydration. Choose once for each player.
  function itemsFor(short: number) {
    if (!local || !short) return game.media;
    const quality = qualityInput();
    const mbps = reportedMbps();
    const kbps = clipRate.read() ?? (mbps ? mbps * 1000 : null);
    return game.media.map(item => {
      if (item.kind !== "video" || !item.folder || !item.ladder?.length) return item;
      const size = pickSize({ sizes: item.ladder, boxShortPx: short, pixelRatio: devicePixelRatio, kbps, ...quality });
      return { ...item, src: item.folder + size + ".mp4" };
    });
  }
  const inline = $derived(itemsFor(local && box ? Math.min(box.clientWidth, box.clientHeight) : 0));
  const full = $derived(itemsFor(viewing ? Math.min(innerWidth, innerHeight) : 0));
  const trailer = $derived(inline.find(item => item.kind === "video"));
  // The server knows only the size. Every file counts, even those a game loads later, so a time errs long.
  const ready = $derived(readyIn(game.bytes, local ? knownKbps(clipRate.read(), reportedMbps()) : null, words.locale, copy));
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
    <MediaViewer items={full} bind:open={viewing} bind:at {onshare}>
      {#snippet still(item)}<img src={item.poster} alt={item.label} />{/snippet}
    </MediaViewer>
  </section>
{/if}
<section class="heading" class:full={!game.media.length}>
  <h1>{game.name}{#if badge} <span class="badge" role="img" aria-label={words.playtest.badge} title={words.playtest.badge}><Icon name="pad" /></span>{/if}</h1>
  <div class="maker">
    <strong>{game.maker}</strong>
    {#if !own}
      {#if handle}<FollowButton {following} state={followState} onclick={onfollow} />{/if}
      <IconButton size="small" icon="bell" label={copy.bell(game.name)} on={updates} aria-pressed={updates}
        data-state={updatesState === "rest" ? updates ? "on" : "off" : updatesState}
        aria-busy={updatesState === "saving"} onclick={onupdates} />
    {/if}
  </div>
  <div class="tags">
    <b>{w.ages[game.age]}</b>
    {#if game.tags.length}
      <Chips chips={game.tags.map(value => ({ value, label: value }))} value={[]} label={w.tags} onpick={ontag} />
    {/if}
  </div>
  <div class="numbers">
    <div>{w.reviews}<strong>{mean == null ? pickReviewWords(words.locale).fresh : mean.toFixed(1)}</strong></div>
    {#if game.week !== null}<div>{w.week}<strong>{typeof game.week === "number" ? format.number(game.week) : game.week}</strong></div>{/if}
    <div>{w.out}<strong>{game.released ? format.date(game.released) : w.dash}</strong></div>
    <div>{ready?.timed ? w.ready : w.size}
      {#if ready}<strong class="ready" data-room={ready.room}><span aria-hidden="true">{ready.shown}</span><span class="unseen">{ready.spoken}</span></strong>
      {:else}<strong>{w.dash}</strong>{/if}
    </div>
  </div>
  {#if release}<strong class="release" class:out={!soon}>{release}</strong>{/if}
  <div class="actions">
    {#if showPlay}<PlayButton onclick={onplay} />{/if}
    {#if soon && (showPlay || picked)}
      <IconButton icon={wishlisted ? "check" : "heart"} label={wishlisted ? words.play.wishlisted : words.play.wishlist}
        on={wishlisted} aria-pressed={wishlisted} aria-busy={wishlistState === "saving"}
        data-state={wishlistState === "saving" ? "busy" : wishlisted ? "wishlisted" : "wishlist"}
        onclick={wishlistState === "saving" ? undefined : onwishlist} />
    {:else if soon}
      <div class="wishlist" class:wished={wishlisted} {@attach wishlistPressed}>
        <PlayButton kind={wishlisted ? "wishlisted" : "wishlist"} onclick={onwishlist}
          state={wishlistState === "saving" ? "busy" : wishlistState} />
      </div>
    {/if}
    <IconButton icon="repost" label={words.rail.repost} on={reposted} aria-pressed={reposted}
      data-state={repostState === "rest" ? reposted ? "on" : "off" : repostState}
      aria-busy={repostState === "saving"} onclick={onrepost} />
    <Button variant="plain" aria-label={words.common.share} data-share onclick={onshare}><Icon name="share" /></Button>
  </div>
  {#if notes}<div class="notes">{@render notes(onplay)}</div>{/if}
</section>
<style>
  .badge { display: inline-flex; vertical-align: middle; color: var(--pg-accent); --icon: var(--space-6); }
  .maker { display: flex; gap: var(--space-2); align-items: center; }
  .maker strong { margin-right: auto; min-width: 0; }
  .maker :global(button) { scroll-margin-block-start: var(--top-row-height); }
  .maker :global(.follow) { padding-inline: var(--space-3); color: var(--pg-text); }
  .maker :global(.round:not(.rk-glass)), .actions :global(.round:not(.rk-glass)) { background: var(--pg-bg); color: var(--pg-text); }
  .maker :global(.follow.on), .maker :global(.round.on:not(.rk-glass)), .actions :global(.round.on:not(.rk-glass)) { background: var(--pg-text); color: var(--pg-card); box-shadow: none; }
  .release { color: var(--pg-accent); }
  .release:not(.out) { min-block-size: 2lh; }
  .out { background: var(--pg-bg); color: var(--pg-text); border-radius: var(--radius-field); padding: var(--space-3); }
  section { min-width: 0; display: grid; gap: var(--space-3); padding: var(--space-5); border-radius: var(--radius-tile); background: var(--pg-card); }
  [data-moving] { transform-origin: top left; }
  [data-moving="yes"] { position: relative; z-index: var(--layer-dim); }
  .gallery { padding: var(--space-2); gap: var(--space-1); align-self: start; grid-template-columns: minmax(0, 1fr); }
  img { width: 100%; display: block; }
  .heading { align-content: start; grid-template-columns: minmax(0, 1fr); }
  .full { grid-column: 1 / -1; }
  h1 { font: var(--pg-title-weight) var(--title-lg)/1.05 var(--pg-font); margin: 0; }
  .tags, .actions { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
  .tags b, .tags :global(.rk-chip) { background: var(--pg-bg); }
  .tags b { padding: var(--space-2) var(--space-3); border-radius: var(--radius-chip); }
  .actions { align-items: stretch; container-type: inline-size; }
  .actions :global(.button.plain) { width: var(--target); padding: 0; background: var(--pg-bg); color: var(--pg-text); }
  .actions :global(.round) { height: auto; min-height: var(--target); }
  .wishlist { display: flex; flex: 1; min-width: 0; }
  .actions :global(.play) { flex: 1; min-width: 0; padding-inline: var(--space-3); }
  .wishlist :global(.play) { font-size: var(--text-lg); gap: var(--space-2); }
  .wishlist.wished :global(.play:not(.rk-glass-pay)) { color: var(--pg-text); background: var(--pg-bg); }
  @container (max-width: 21rem) {
    .actions :global(.button.plain), .actions :global(.round) { width: var(--target-small); }
    .wishlist :global(.play) { font-size: var(--text-md); }
  }
  .numbers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
  .numbers div { display: grid; align-content: start; gap: var(--space-1); background: var(--pg-bg); padding: var(--space-3); border-radius: var(--radius-field); color: var(--pg-soft); font-size: var(--text-sm); }
  .numbers div:first-child:nth-last-child(3) { grid-column: 1 / -1; }
  .numbers strong { color: var(--pg-text); font-size: var(--text-lg); }
  /* A time can take two lines in a narrow box where a size takes one. Keep its room from the first paint. */
  .ready { display: grid; }
  .ready::after { content: attr(data-room); visibility: hidden; }
  .ready::after, .ready [aria-hidden] { grid-area: 1 / 1; }
  .unseen { position: absolute; width: var(--thin-line); height: var(--thin-line); overflow: hidden; clip-path: inset(50%); }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    h1 { font-size: var(--title-md); }
    .heading { padding: var(--space-3); gap: var(--space-2); }
    .actions, .notes, .release { order: -1; }
    h1, .maker { order: -2; }
    .actions :global(.play) { min-height: var(--target); padding-inline: var(--space-2); }
    .numbers div { padding: var(--space-2); }
  }
</style>
