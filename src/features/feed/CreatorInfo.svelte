<!-- Instagram Reels, feed-a-reels.html#fresh.fanclip. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { shortCount } from "../../lib/words/short.ts";
  import type { FeedClip } from "./service.ts";
  import type { Pending } from "./clip-actions.svelte.ts";
  import { count } from "./post-count.ts";

  let {
    item,
    press,
    failed,
  }: { item: FeedClip & { pending?: Pending }; press: (kind: string) => void; failed: boolean } = $props();
  const words = pickCreatorsWords(getWords().locale),
    w = words.feed;
  const post = $derived(item.post!),
    creator = $derived(post.creator);
  const pending = $derived(item.pending?.follow);
  const stream = $derived(post.stream);
  const short = shortCount(words.locale);

  // Measure playback, not wall time. Ignore seeks, stalls, other videos and time under a covering screen.
  $effect(() => {
    const id = post.id;
    let seconds = 0,
      last = 0;
    function heard(event: Event) {
      const video = event.target;
      if (
        !(video instanceof HTMLVideoElement) ||
        video.closest("[data-current=true]")?.getAttribute("data-id") !== "post." + id
      )
        return;
      const elapsed = video.currentTime - last;
      last = video.currentTime;
      if (document.hidden || video.seeking || elapsed <= 0 || elapsed > 1) return;
      seconds += elapsed;
      if (seconds >= 3) {
        document.removeEventListener("timeupdate", heard, true);
        count(id);
      }
    }
    document.addEventListener("timeupdate", heard, true);
    return () => document.removeEventListener("timeupdate", heard, true);
  });
</script>

<section class="info" data-post={post.id}>
  <div class="who">
    <span class="faceplate">
      <Face name={creator.name} src={creator.photo ?? undefined} />
      <span
        role="img"
        aria-label={stream ? (stream.live ? w.liveNow : words.viewer.wasOn(words.places[stream.place])) : w.fanClip}
      >
        <Icon name={stream ? "live" : "camera"} size="small" />
      </span>
    </span>
    {#if creator.handle}<a
        href={resolve("/[handle=at]", { handle: "@" + creator.handle })}
        aria-label={w.who(creator.name)}
      >
        {creator.name}
      </a>{:else}<strong>{creator.name}</strong>{/if}
    {#if creator.handle && !creator.mine}
      <FollowButton
        overClip
        following={!!item.maker?.following}
        state={pending === "failed" ? "failed" : pending ? "saving" : "rest"}
        onclick={() => press("follow")}
      />
    {/if}
  </div>
  {#if stream?.live}
    {@const count = stream.watching}
    <span
      class="live rk-glass"
      role="img"
      aria-label={count === null ? w.liveNow : w.watchingSaid(short(count), count)}
    >
      <b>{w.live}</b>{#if count !== null}
        <span>{w.watching(short(count), count)}</span>{/if}
    </span>
  {:else if stream}
    <div class="ended">
      {w.was(creator.name, words.places[stream.place])}{#if stream.endedAgoMs !== undefined}
        · {w.ended(w.ago(stream.endedAgoMs))}{/if}
    </div>
  {/if}
  <h1><Button variant="plain" onclick={() => press("game")}><span>{item.name}</span></Button></h1>
  {#if post.by}
    {#if post.by.handle}<a href={resolve("/[handle=at]", { handle: "@" + post.by.handle })}>
        {words.clip.by(post.by.name)}
      </a>{:else}<span>{words.clip.by(post.by.name)}</span>{/if}
  {/if}
  {#if !failed && post.says}<p>{post.says}</p>{/if}
  <div class:pair={!!stream?.pages}>
    <PlayButton activateFirst overClip kind="play" onclick={() => press("play")} />
    {#if stream?.pages?.frame}
      <Button variant="quiet" overClip onclick={() => press("watch")}>
        <Icon name="live" size="small" />{w.watch}
      </Button>
    {:else if stream?.pages}
      <a class="rk-glass" href={stream.pages.channel} rel="external noreferrer" target="_blank">
        {w.watchOn(words.places[stream.place])}
      </a>
    {/if}
  </div>
</section>

<style>
  .info {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--feed-gap);
    color: var(--chalk);
    text-shadow: var(--glass-ink);
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--feed-gap);
    max-width: 100%;
    font-weight: var(--weight-strong);
  }
  .faceplate {
    position: relative;
    flex: none;
  }
  .faceplate span {
    position: absolute;
    bottom: 0;
    right: calc(-1 * var(--space-1));
    background: var(--done);
    border-radius: var(--radius-round);
    display: grid;
    padding: var(--space-1);
  }
  a,
  strong,
  h1,
  h1 span,
  p,
  .info > span {
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: inherit;
    margin: 0;
  }
  a {
    text-decoration: none;
  }
  .live,
  .pair,
  .pair a {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .live {
    background: var(--glass-tabs);
    padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1);
    border-radius: var(--radius-button);
    font-weight: var(--weight-strong);
  }
  .live:has(> b:only-child) {
    padding-right: var(--space-1);
  }
  .live b {
    padding: var(--space-1) var(--space-2);
    background: var(--coral);
    color: var(--felt);
    border-radius: var(--radius-field);
    text-shadow: none;
  }
  .ended {
    overflow-wrap: anywhere;
  }
  .pair {
    flex-wrap: wrap;
    max-width: 100%;
  }
  .info .pair :global(.play) {
    margin-top: 0;
  }
  .pair a {
    min-height: var(--target-small);
    border-radius: var(--radius-button);
    font-weight: var(--weight-strong);
    padding-inline: var(--space-3);
  }
  h1 {
    font: var(--weight-text) var(--feed-title)/1.05 var(--font-display);
  }
  h1 :global(.button.plain) {
    display: flex;
    min-height: var(--target-small);
    max-width: 100%;
    padding: 0;
    font: inherit;
    color: inherit;
    text-shadow: inherit;
  }
  h1:has(:focus-visible) {
    overflow: visible;
  }
  p {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .info .pair :global(.play),
    .info .pair :global(.button) {
      padding-inline: var(--space-3);
      min-height: var(--target-small);
      font-size: var(--text-md);
      gap: var(--space-1);
    }
  }
  @media (max-width: 37.5rem), (max-height: 45rem) {
    .info {
      gap: var(--space-1);
      font-size: var(--text-sm);
    }
    .who :global(.face) {
      width: var(--face-small);
      height: var(--face-small);
    }
    .info :global(.follow) {
      padding-inline: var(--space-3);
      font-size: var(--text-sm);
    }
    .info :global(.play) {
      min-height: var(--target);
      padding-inline: var(--space-7);
      font-size: var(--text-lg);
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    p {
      display: none;
    }
    .info :global(.play) {
      min-height: var(--target-small);
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .info {
      gap: var(--feed-gap);
      font-size: var(--text-md);
    }
    strong,
    .live,
    p {
      font-size: var(--text-lg);
    }
    .who :global(.face) {
      width: var(--face);
      height: var(--face);
    }
    .info :global(.follow) {
      padding-inline: var(--space-4);
      font-size: var(--text-md);
    }
    .info .pair {
      margin-top: var(--feed-small);
    }
    .info :global(.play) {
      min-height: var(--target-big);
      padding-inline: var(--play-pad);
      margin-top: var(--feed-small);
      font-size: var(--play-text);
    }
  }
</style>
