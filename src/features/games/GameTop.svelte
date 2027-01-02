<!-- Xbox Game Pass game header, with the Reels trailer. -->
<script module lang="ts">
  import type { ReviewWords } from "../../lib/words/reviews/index.ts";

  type Phase = "rest" | "saving";
  export interface GameControls {
    handle?: string | null;
    own?: boolean;
    staff?: boolean;
    /** Left out where reviews are off, so their words stay out of the page too. */
    reviewWords?: ReviewWords;
    following?: boolean;
    updates?: boolean;
    wishlisted?: boolean;
    reposted?: boolean;
    followState?: Phase;
    updatesState?: Phase;
    wishlistState?: Phase;
    repostState?: Phase;
    onfollow?: () => void;
    onupdates?: () => void;
    onwishlist?: () => void;
    onrepost?: () => void;
    onshare?: () => void;
    onedit?: () => void;
    onmaker?: (path: string) => void;
    now?: Date;
  }
</script>

<script lang="ts">
  import { pickSize, clipRate } from "../../lib/files/pick-size.ts";
  import { qualityInput } from "../../lib/files/video-quality.ts";
  import { moves } from "../../lib/ui/moves.ts";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { onMount, type Snippet } from "svelte";
  import { cssTimeMs } from "../../lib/ui/css-time.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import { pickKindWords } from "../../lib/words/kinds/index.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import ClipLine from "../../lib/ui/ClipLine.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import MediaStrip from "../../lib/ui/MediaStrip.svelte";
  import Later from "../../lib/ui/Later.svelte";
  import { plainPress } from "../../lib/ui/plain-press.ts";
  import { ahead } from "../../lib/ui/ahead.ts";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { gameSize, type GamePage } from "./page.ts";
  import { tenths } from "../../lib/words/together.ts";

  let {
    game,
    notes,
    badge,
    soon,
    picked,
    onplay,
    onshare,
    ontag,
    moving,
    paused,
    handle,
    own,
    staff,
    reviewWords,
    following,
    updates = false,
    wishlisted = false,
    reposted = false,
    now,
    followState,
    updatesState = "rest",
    wishlistState = "rest",
    repostState = "rest",
    onfollow,
    onupdates,
    onwishlist,
    onrepost,
    onedit,
    onmaker,
  }: GameControls & {
    notes?: Snippet<[() => void]>;
    badge?: boolean;
    soon?: boolean;
    picked?: boolean;
    game: GamePage;
    onplay: () => void;
    onshare: () => void;
    ontag: (tag: string) => void;
    moving: boolean;
    paused: boolean;
  } = $props();
  const words = getWords(),
    w = words.gamePage;
  const score = $derived((page.data.reviews as { score: { mean: number | null; count: number } } | null)?.score);
  const copy = pickGamePageWords(words.locale);
  const kinds: Record<string, string> = pickKindWords(words.locale);
  const format = makeFormat({ language: words.locale, timeZone: "America/Chicago" });
  const updated = $derived(
    now && game.updates[0] ? copy.updated(copy.ago(now.getTime() - game.updates[0].date.getTime())) : undefined,
  );
  let local = $state(false);
  // The day under it is in the player's own time, so its month is too.
  const month = $derived(
    new Intl.DateTimeFormat(words.locale, {
      month: "short",
      year: "numeric",
      ...(!(soon && local) && { timeZone: "America/Chicago" }),
    }),
  );
  onMount(() => {
    local = true;
  });
  const release = $derived.by(() => {
    const at = game.released;
    if (!at) return;
    const remaining = at.getTime() - (now?.getTime() ?? 0);
    if (!soon) return wishlisted && now && remaining <= 0 && remaining > -7 * 86400000 ? copy.outNow : undefined;
    if (!local) return "\u00a0";
    const day = new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long" });
    const time = new Intl.DateTimeFormat(words.locale, {
      hour: "numeric",
      minute: at.getMinutes() ? "2-digit" : undefined,
      timeZoneName: "short",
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
  let viewing = $state(false),
    at = $state(0);
  // The viewer comes once the page is in, so the play page, which has this page ready for Back, never waits for it.
  let early = $state(false);
  onMount(() =>
    ahead(() => {
      early = true;
    }),
  );
  let box: HTMLDivElement | undefined = $state();
  let clip: HTMLVideoElement | undefined = $state();
  export async function grow() {
    if (!box || !moves()) return;
    const { left, top, width, height } = box.getBoundingClientRect();
    const style = getComputedStyle(box);
    const animation = box.animate(
      [
        { transform: "none" },
        { transform: `translate(${-left}px, ${-top}px) scale(${innerWidth / width}, ${innerHeight / height})` },
      ],
      {
        duration: cssTimeMs(style.getPropertyValue("--move-card")),
        easing: style.getPropertyValue("--move-ease"),
        fill: "forwards",
      },
    );
    await animation.finished;
  }
  const wishes = !hides("early");
  const showPlay = $derived(!picked && (!soon || own || staff));
  // Keep the server address through hydration. Choose once for each player.
  function itemsFor(short: number) {
    if (!local || !short) return game.media;
    const quality = qualityInput();
    const { connection } = navigator as Navigator & { connection?: { downlink?: number } };
    const kbps = clipRate.read() ?? (connection?.downlink ? connection.downlink * 1000 : null);
    return game.media.map(item => {
      if (item.kind !== "video" || !item.folder || !item.ladder?.length) return item;
      const size = pickSize({ sizes: item.ladder, boxShortPx: short, pixelRatio: devicePixelRatio, kbps, ...quality });
      return { ...item, src: item.folder + size + ".mp4" };
    });
  }
  const inline = $derived(itemsFor(local && box ? Math.min(box.clientWidth, box.clientHeight) : 0));
  const full = $derived(itemsFor(viewing ? Math.min(innerWidth, innerHeight) : 0));
  const trailer = $derived(inline.find(item => item.kind === "video"));
  const sizeIn = (unitDisplay: "short" | "long") => gameSize(game.bytes, words.locale, copy.under, unitDisplay);
</script>

{#if game.media.length}
  <section class="gallery" aria-label={w.media}>
    <div bind:this={box} data-moving={moving ? "yes" : "no"}>
      {#if trailer}
        <ClipPlayer
          framed
          fixedWide
          solidSound
          loop
          onclip={() => {
            at = 0;
            viewing = true;
          }}
          active={!viewing && !paused}
          bind:video={clip}
          wide={trailer.src}
          poster={trailer.poster}
          label={game.name}
        />
        <span class="along"><ClipLine video={clip} /></span>
      {:else if game.media[0]}<img src={game.media[0].src} alt={game.media[0].label} />{/if}
    </div>
    <MediaStrip
      items={game.media}
      picked={at}
      onpick={i => {
        at = i;
        viewing = true;
      }}
    >
      {#snippet still(item, i)}<img src={game.media[i]?.poster} alt={item.label} />{/snippet}
    </MediaStrip>
    <Later
      bind:open={viewing}
      {early}
      load={() => import("../../lib/ui/MediaViewer.svelte")}
      items={full}
      {at}
      onat={(to: number) => {
        at = to;
      }}
      {onshare}
    >
      {#snippet still(item: GamePage["media"][number])}<img src={item.poster} alt={item.label} />{/snippet}
    </Later>
  </section>
{/if}
<section class="heading" class:full={!game.media.length}>
  <h1>
    {game.name}{#if badge}
      <span class="badge" role="img" aria-label={words.playtest.badge} title={words.playtest.badge}>
        <Icon name="pad" />
      </span>{/if}
  </h1>
  <div class="maker">
    {#snippet who()}
      <Face src={game.makerPhoto ?? undefined} name={game.maker} size="small" />
      <strong>{game.maker}</strong>
    {/snippet}
    {#if handle}
      {@const path = resolve("/[handle=at]", { handle: "@" + handle })}
      <a href={path} aria-label={game.maker} onclick={plainPress(onmaker && (() => onmaker(path)))}>{@render who()}</a>
    {:else}{@render who()}{/if}
    {#if !own}
      {#if handle}<FollowButton {following} state={followState} onclick={onfollow} />{/if}
      <IconButton
        size="small"
        icon="bell"
        label={copy.bell(game.name)}
        on={updates}
        aria-pressed={updates}
        data-state={updatesState === "rest" ? (updates ? "on" : "off") : updatesState}
        aria-busy={updatesState === "saving"}
        onclick={onupdates}
      />
    {/if}
  </div>
  {#if game.line}<p class="line">{game.line}</p>{/if}
  <div class="tags">
    <b>{w.ages[game.age]}</b>
    {#if game.tags.length}
      <!-- A press opens Search, so these are buttons and not a choice. -->
      <div class="kinds" role="group" aria-label={w.tags}>
        {#each game.tags.map(tag => kinds[tag] ?? tag) as kind (kind)}
          <button type="button" class="kind" onclick={() => ontag(kind)}>{kind}</button>
        {/each}
      </div>
    {/if}
  </div>
  <div class="numbers">
    {#if reviewWords && !hides("reviews")}<div>
        {w.reviews}<strong>{score?.mean == null ? reviewWords.fresh : tenths(score.mean, words.locale)}</strong>
        <small>
          {score?.mean && score.mean >= 4.5
            ? reviewWords.loved
            : score?.count
              ? reviewWords.count(score.count)
              : reviewWords.none}
        </small>
      </div>{/if}
    {#if game.week !== null}<div>
        {w.week}<strong>{typeof game.week === "number" ? format.number(game.week) : game.week}</strong>
        <small>{copy.played}</small>
      </div>{/if}
    {#if game.released}<div>
        {soon ? copy.comes : w.out}<strong>{month.format(game.released)}</strong>
        {#if updated && !soon}<small>{updated}</small>{/if}
      </div>{/if}
    <div>
      {w.size}<strong>
        <span aria-hidden="true">{sizeIn("short")}</span><span class="unseen">{sizeIn("long")}</span>
      </strong>
      <small>{copy.noDownload}</small>
    </div>
  </div>
  {#if release}<strong class="release" class:out={!soon}>{release}</strong>{/if}
  <div class="actions">
    {#if showPlay}<PlayButton onclick={onplay} />{/if}
    {#if soon && wishes && (showPlay || picked)}
      <IconButton
        icon={wishlisted ? "check" : "heart"}
        label={wishlisted ? words.play.wishlisted : words.play.wishlist}
        on={wishlisted}
        aria-pressed={wishlisted}
        aria-busy={wishlistState === "saving"}
        data-state={wishlistState === "saving" ? "busy" : wishlisted ? "wishlisted" : "wishlist"}
        onclick={wishlistState === "saving" ? undefined : onwishlist}
      />
    {:else if soon && wishes}
      <div class="wishlist" class:wished={wishlisted} {@attach wishlistPressed}>
        <PlayButton
          kind={wishlisted ? "wishlisted" : "wishlist"}
          onclick={onwishlist}
          state={wishlistState === "saving" ? "busy" : wishlistState}
        />
      </div>
    {/if}
    {#if !hides("reposts")}<Button
        variant="plain"
        aria-label={words.rail.repost}
        aria-pressed={reposted}
        data-state={repostState === "rest" ? (reposted ? "on" : "off") : repostState}
        aria-busy={repostState === "saving"}
        onclick={onrepost}
      >
        <Icon name="repost" /><span class="word">{words.rail.repost}</span>
      </Button>{/if}
    <Button variant="plain" aria-label={words.common.share} data-share onclick={onshare}>
      <Icon name="share" /><span class="word">{words.common.share}</span>
    </Button>
  </div>
  {#if showPlay && !game.controls.includes("touch")}
    <p class="line pad" class:keys={game.controls.includes("keyboard_mouse")}>{copy.needsPad}</p>
  {/if}
  {#if notes}<div class="notes">{@render notes(onplay)}</div>{/if}
  {#if own}
    <div class="own">
      <p><b>{copy.own.title}</b>{copy.own.line}</p>
      <Button variant="quiet" onclick={onedit}><Icon name="edit" size="small" />{copy.own.edit}</Button>
    </div>
  {/if}
</section>

<style>
  /* What takes the focus stays clear of the top row, or a gamepad skips what is beside it. */
  section :global(:is(button, a)) {
    scroll-margin-block-start: calc(var(--top-row-height) + var(--space-2));
  }
  .badge {
    display: inline-flex;
    margin-inline-start: var(--space-2);
    vertical-align: middle;
    color: var(--pg-accent);
    --icon: var(--space-6);
  }
  .maker {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  .maker a {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
    min-height: var(--target-small);
    margin-right: auto;
    color: inherit;
    text-decoration: none;
  }
  .maker a:active {
    transform: scale(var(--press-scale));
  }
  .maker strong {
    margin-right: auto;
    min-width: 0;
  }
  .maker:not(:lang(en)) :is(a, strong) {
    min-width: min-content;
    overflow-wrap: break-word;
  }
  .maker :global(.follow) {
    padding-inline: var(--space-3);
    color: var(--pg-text);
  }
  .maker :global(.round:not(.rk-glass)),
  .actions :global(.round:not(.rk-glass)) {
    background: var(--pg-bg);
    color: var(--pg-text);
  }
  .maker :global(.follow.on),
  .maker :global(.round.on:not(.rk-glass)),
  .actions :global(.round.on:not(.rk-glass)) {
    background: var(--pg-text);
    color: var(--pg-card);
    box-shadow: none;
  }
  .release {
    color: var(--pg-accent);
  }
  .release:not(.out) {
    min-block-size: 2lh;
  }
  .out {
    background: var(--pg-bg);
    color: var(--pg-text);
    border-radius: var(--radius-field);
    padding: var(--space-3);
  }
  section {
    min-width: 0;
    display: grid;
    gap: var(--space-3);
    padding: var(--space-5);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  [data-moving] {
    position: relative;
    overflow: hidden;
    border-radius: var(--radius-field);
    transform-origin: top left;
  }
  .along {
    position: absolute;
    inset: auto 0 0;
  }
  .line {
    margin: 0;
    color: var(--pg-soft);
  }
  /* Only where they can't play yet: with no mouse for a game that takes one, and no gamepad in use. */
  :global([data-pad]) .pad {
    display: none;
  }
  @media (any-pointer: fine) {
    .keys {
      display: none;
    }
  }
  [data-moving="yes"] {
    z-index: var(--layer-dim);
  }
  .gallery {
    padding: var(--space-2);
    gap: var(--space-1);
    align-self: start;
    grid-template-columns: minmax(0, 1fr);
  }
  img {
    width: 100%;
    display: block;
  }
  .heading {
    align-content: start;
    grid-template-columns: minmax(0, 1fr);
  }
  .full {
    grid-column: 1 / -1;
  }
  h1 {
    font: var(--pg-title-weight) var(--title-lg)/1.05 var(--pg-font);
    margin: 0;
  }
  .tags,
  .actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .tags b,
  .kind {
    background: var(--pg-bg);
  }
  .kinds {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .kind {
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-chip);
    color: var(--pg-text);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    cursor: pointer;
  }
  .tags b {
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-chip);
  }
  @media (max-width: 25rem) {
    .maker:not(:lang(en)) :global(.follow) {
      padding-inline: var(--space-2);
      gap: var(--space-2);
      font-size: var(--text-sm);
    }
    .actions:not(:lang(en)) :global(.play) {
      gap: var(--space-2);
      font-size: var(--text-xl);
    }
    .wishlist:not(:lang(en)) :global(.play) {
      font-size: var(--text-lg);
    }
  }
  /* Beside three round buttons a word longer than any of our languages has would run out of it. */
  .actions:not(:lang(en)) :global(.play) {
    overflow-wrap: anywhere;
  }
  @media (min-width: 25.0625rem) {
    .actions:has(> :global(.round)):not(:lang(en)) :global(.play) {
      gap: var(--space-1);
      padding-inline: var(--space-1);
      font-size: var(--text-lg);
    }
  }
  .actions {
    align-items: stretch;
    container-type: inline-size;
  }
  /* Play has a row of its own, over Repost and Share with their words. An upright phone has them beside it as pictures. */
  .actions :global(.button.plain) {
    flex: 1 1 0;
    gap: var(--space-2);
    padding: 0 var(--space-2);
    background: var(--pg-bg);
    color: var(--pg-text);
    font-size: var(--text-md);
  }
  .actions :global(.button.plain[aria-pressed="true"]) {
    background: var(--pg-text);
    color: var(--pg-card);
  }
  .actions :global(.round) {
    height: auto;
    min-height: var(--target);
  }
  .wishlist {
    display: flex;
    flex: 1 1 100%;
    min-width: 0;
  }
  .actions :global(.play) {
    flex: 1 1 100%;
    min-width: 0;
    padding-inline: var(--space-3);
  }
  .actions:has(> :global(.round)) :global(.play) {
    flex-basis: calc(100% - var(--target) - var(--space-2));
  }
  .wishlist :global(.play) {
    font-size: var(--text-lg);
    gap: var(--space-2);
  }
  .wishlist.wished :global(.play:not(.rk-glass-pay)) {
    color: var(--pg-text);
    background: var(--pg-bg);
  }
  .own {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--pg-bg);
  }
  .own p {
    flex: 1 1 10rem;
    margin: 0;
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
  .own b {
    display: block;
    color: var(--pg-text);
    font-size: var(--text-md);
  }
  .own:not(:lang(en)) {
    overflow-wrap: break-word;
  }
  .own :global(.button) {
    min-height: var(--target-small);
    padding-inline: var(--space-4);
    gap: var(--space-2);
    font-size: var(--text-md);
  }
  .numbers {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .numbers div {
    display: grid;
    align-content: start;
    gap: var(--space-1);
    background: var(--pg-bg);
    padding: var(--space-3);
    border-radius: var(--radius-field);
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
  .numbers div:first-child:nth-last-child(3) {
    grid-column: 1 / -1;
  }
  .numbers strong {
    color: var(--pg-text);
    font-size: var(--title-sm);
    line-height: var(--line-tight);
  }
  .numbers small {
    font-size: inherit;
    line-height: var(--line-tight);
  }
  .unseen {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    clip-path: inset(50%);
  }
  /* An upright tablet has room for the boxes in one row. */
  @media (min-width: 37.5625rem) and (orientation: portrait) {
    .numbers {
      grid-template-columns: none;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
    }
    .numbers div:first-child:nth-last-child(3) {
      grid-column: auto;
    }
    .actions :global(.play),
    .wishlist {
      flex: 1;
    }
    .actions:has(> :global(.round)) :global(.play) {
      flex-basis: 0;
    }
    .actions :global(.button.plain) {
      flex: none;
      padding-inline: var(--space-5);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .word {
      display: none;
    }
    .own {
      order: -1;
    }
    .actions :global(.play),
    .wishlist {
      flex: 1;
    }
    .actions:has(> :global(.round)) :global(.play) {
      flex-basis: 0;
    }
    .actions :global(.button.plain) {
      flex: none;
      width: var(--target);
      padding: 0;
    }
    @container (max-width: 21rem) {
      .actions :global(.button.plain),
      .actions :global(.round) {
        width: var(--target-small);
      }
      .wishlist :global(.play) {
        font-size: var(--text-md);
      }
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    h1 {
      font-size: var(--title-md);
    }
    .heading {
      padding: var(--space-3);
      gap: var(--space-2);
    }
    .actions,
    .pad,
    .notes,
    .release {
      order: -1;
    }
    h1,
    .maker {
      order: -2;
    }
    .actions :global(.play) {
      min-height: var(--target);
      padding-inline: var(--space-2);
    }
    .numbers div {
      padding: var(--space-2);
    }
  }
  /* With Play and the wishlist both there, a sideways phone has room for one row only, so Repost and Share are pictures. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .actions:has(> :global(.round)) .word {
      display: none;
    }
    .actions:has(> :global(.round)) :global(.play) {
      flex: 1 1 0;
    }
    .actions:has(> :global(.round)) :global(.button.plain) {
      flex: none;
      width: var(--target);
      padding: 0;
    }
  }
</style>
