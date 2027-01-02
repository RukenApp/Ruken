<!-- Instagram Reels maker and caption, with Game Pass Play. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "../../lib/ui/words.ts";
  import { plainPress } from "../../lib/ui/plain-press.ts";
  import Icon from "../../lib/ui/Icon.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import { shortCount } from "../../lib/words/short.ts";
  import type { Pending } from "./clip-actions.svelte.ts";
  import type { FeedClip } from "./service.ts";
  const words = getWords();
  let {
    item,
    press,
    failed = false,
  }: {
    failed?: boolean;
    item: Pick<
      FeedClip,
      "slug" | "name" | "oneLine" | "maker" | "playtestBadge" | "soon" | "earlyPlay" | "wishlisted" | "playing"
    > & { friends?: FeedClip["friends"]; pending?: Pending };
    press: (kind: string) => void;
  } = $props();
  const wish = $derived(item.soon && !item.earlyPlay);
  const kind = $derived(wish ? (item.wishlisted ? "wishlisted" : "wishlist") : (item.earlyPlay ?? "play"));
</script>

<section class="info" class:failed>
  {#if item.friends?.faces.length}
    <div class="friends">
      {#each item.friends.faces as friend (friend)}
        <Face name={friend.name} src={friend.photo ?? undefined} size="small" />
      {/each}
      <Icon name="heart" filled size="small" />
    </div>
  {/if}
  {#if item.maker}
    {@const { handle, listed, name, photo } = item.maker}
    {#snippet who()}<Face {name} src={photo ?? undefined} /><strong>{name}</strong>{/snippet}
    <div>
      {#if listed}<a
          class="who"
          href={resolve("/[handle=at]", { handle: "@" + handle })}
          aria-label={name}
          onclick={plainPress(() => press("maker"))}
        >
          {@render who()}
        </a>{:else}{@render who()}{/if}
      {#if !item.maker.mine && item.maker.listed}
        <FollowButton
          overClip
          following={item.maker.following}
          state={item.pending?.follow === "failed" ? "failed" : item.pending?.follow ? "saving" : "rest"}
          onclick={() => press("follow")}
        />
      {/if}
    </div>
  {/if}
  <div class="title">
    <h1>
      <a href={resolve("/g/[slug]", { slug: item.slug })} onclick={plainPress(() => press("game"))}>
        <span>{item.name}</span>{#if item.playtestBadge}<span
            class="badge"
            role="img"
            aria-label={words.playtest.badge}
            title={words.playtest.badge}
          >
            <Icon name="pad" />
          </span>{/if}
      </a>
    </h1>
    {#if item.playing}<span
        role="img"
        aria-label={words.feed.playingNow(item.playing.toLocaleString(words.locale), item.playing)}
        data-pulse="shown"
      >
        {words.feed.playing(shortCount(words.locale)(item.playing), item.playing)}
      </span>{/if}
  </div>
  {#if !failed}<p>{item.oneLine}</p>{/if}
  <PlayButton
    activateFirst
    overClip
    {kind}
    state={item.pending?.wishlist === "failed" ? "failed" : item.pending?.wishlist ? "busy" : "rest"}
    onclick={() => press(wish ? "wishlist" : "play")}
  />
</section>

<style>
  .info {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--feed-gap);
    text-shadow: var(--glass-ink);
    color: var(--chalk);
  }
  div {
    display: flex;
    align-items: center;
    gap: var(--feed-gap);
    max-width: 100%;
  }
  .friends {
    gap: var(--space-1);
    color: var(--pip);
  }
  strong,
  h1,
  p {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }
  p {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    white-space: normal;
  }
  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    min-width: var(--target-small);
    min-height: var(--target-small);
    max-width: 100%;
    text-align: left;
    color: inherit;
    text-decoration: none;
  }
  .who {
    gap: var(--feed-gap);
    min-width: 0;
  }
  a:active {
    transform: scale(var(--press-scale));
  }
  h1:has(:focus-visible) {
    overflow: visible;
  }
  .badge {
    display: inline-flex;
    flex: none;
    color: var(--pay-light);
  }
  /* Two lines before a name is cut: a narrow phone or large letters leave a long one no room on one. */
  strong,
  h1 span:first-child {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    white-space: normal;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  h1 {
    font: var(--weight-text) var(--feed-title)/1.05 var(--font-display);
  }
  /* How many are playing now (feed-a-reels.html#fresh.playing): a dot in a ring that stands still, and the number in words. A long name gives
     way to it, and on an upright phone it is under the name. */
  .title {
    gap: 0.875rem;
  }
  .title h1 {
    min-width: 0;
  }
  [data-pulse] {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.875rem;
    font: var(--weight-strong) var(--text-md)/1 var(--font-text);
  }
  [data-pulse]::before {
    content: "";
    width: 0.75rem;
    height: 0.75rem;
    border-radius: var(--radius-round);
    corner-shape: var(--corner-round);
    background: var(--sage);
    box-shadow: 0 0 0 var(--line) var(--dim);
    outline: var(--line) solid color-mix(in srgb, var(--sage) 70%, transparent);
    outline-offset: var(--space-1);
  }
  strong,
  p {
    font-size: var(--text-lg);
  }
  .info :global(.play) {
    margin-top: var(--feed-small);
  }
  @media (max-width: 37.5rem), (max-height: 45rem) {
    strong {
      font-size: var(--text-sm);
    }
    p {
      font-size: var(--text-md);
    }
    .info :global(.face) {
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
      margin-top: var(--space-1);
      font-size: var(--text-lg);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .title {
      flex-direction: column;
      align-items: start;
      gap: 0;
    }
    [data-pulse] {
      margin-left: 0.375rem;
      font-size: 0.95rem;
    }
    [data-pulse]::before {
      width: 0.625rem;
      height: 0.625rem;
    }
  }
  @media (orientation: landscape) and (31.25rem < height <= 38rem) {
    .info.failed {
      gap: var(--space-1);
    }
    .info.failed :global(.play) {
      margin-top: 0;
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    p {
      display: none;
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 22rem) {
    .info :global(.play) {
      min-height: var(--target-small);
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    strong,
    p {
      font-size: var(--text-lg);
    }
    .info :global(.face) {
      width: var(--face);
      height: var(--face);
    }
    .info :global(.follow) {
      padding-inline: var(--space-4);
      font-size: var(--text-md);
    }
    .info :global(.play) {
      min-height: var(--target-big);
      padding-inline: var(--play-pad);
      margin-top: var(--feed-small);
      font-size: var(--play-text);
    }
  }
</style>
