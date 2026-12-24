<!-- Instagram Reels maker and caption, with Game Pass Play. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import Icon from "../../lib/ui/Icon.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import PlayingNow from "../../lib/ui/PlayingNow.svelte";
  import type { Pending } from "./clip-actions.svelte.ts";
  import type { FeedClip } from "./service.ts";
  const words = getWords();
  let { item, press, failed = false }: { failed?: boolean; item: Pick<FeedClip, "name" | "oneLine" | "maker" | "playtestBadge" | "soon" | "earlyPlay" | "wishlisted" | "playing"> & { friends?: FeedClip["friends"]; pending?: Pending }; press: (kind: string) => void } = $props();
  const wish = $derived(item.soon && !item.earlyPlay);
  const kind = $derived(wish ? item.wishlisted ? "wishlisted" : "wishlist" : item.earlyPlay ?? "play");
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
    <div>
      <Face name={item.maker.name} src={item.maker.photo ?? undefined} /><strong>{item.maker.name}</strong>
      {#if !item.maker.mine && item.maker.listed}
        <FollowButton overClip following={item.maker.following}
          state={item.pending?.follow === "failed" ? "failed" : item.pending?.follow ? "saving" : "rest"}
          onclick={() => press("follow")} />
      {/if}
    </div>
  {/if}
  <h1><Button variant="plain" onclick={() => press("game")}><span>{item.name}</span>{#if item.playtestBadge}<span class="badge" role="img" aria-label={words.playtest.badge} title={words.playtest.badge}><Icon name="pad" /></span>{/if}</Button>{#if item.playing}<PlayingNow people={item.playing} />{/if}</h1>
  {#if !failed}<p>{item.oneLine}</p>{/if}
  <PlayButton activateFirst overClip {kind}
    state={item.pending?.wishlist === "failed" ? "failed" : item.pending?.wishlist ? "busy" : "rest"}
    onclick={() => press(wish ? "wishlist" : "play")} />
</section>
<style>
  .info { display: flex; flex-direction: column; align-items: flex-start; gap: var(--feed-gap); text-shadow: var(--glass-ink); color: var(--chalk); }
  div { display: flex; align-items: center; gap: var(--feed-gap); max-width: 100%; }
  .friends { gap: var(--space-1); color: var(--pip); }
  strong,
  h1,
  p { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  p { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; }
  h1 :global(.button.plain) {
    display: inline-flex; align-items: center; padding: 0;
    min-width: var(--target-small); min-height: var(--target-small); max-width: 100%;
    text-align: left; color: inherit; text-shadow: inherit; font: inherit;
  }
  h1:has(:focus-visible) { overflow: visible; }
  .badge { display: inline-flex; flex: none; color: var(--pay-light); }
  h1 span:first-child { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  h1 { font: var(--weight-text) var(--feed-title)/1.05 var(--font-display); }
  /* With a number beside it, a long name gives way. On an upright phone the number is under the name. */
  h1:has(:global([data-pulse])) { display: flex; align-items: center; overflow: visible; }
  strong,
  p { font-size: var(--text-lg); }
  .info :global(.play) { margin-top: var(--feed-small); }
  @media (max-width: 37.5rem), (max-height: 45rem) {
    strong { font-size: var(--text-sm); }
    p { font-size: var(--text-md); }
    .info :global(.face) { width: var(--face-small); height: var(--face-small); }
    .info :global(.follow) { padding-inline: var(--space-3); font-size: var(--text-sm); }
    .info :global(.play) { min-height: var(--target); padding-inline: var(--space-7); margin-top: var(--space-1); font-size: var(--text-lg); }
  }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    h1:has(:global([data-pulse])) { flex-direction: column; align-items: start; }
  }
  @media (orientation: landscape) and (31.25rem < height <= 38rem) {
    .info.failed { gap: var(--space-1); }
    .info.failed :global(.play) { margin-top: 0; }
  }
  @media (orientation: landscape) and (max-height: 31.25rem) {
    p { display: none; }
  }
  @media (orientation: landscape) and (max-height: 22rem) {
    .info :global(.play) { min-height: var(--target-small); }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    strong, p { font-size: var(--text-lg); }
    .info :global(.face) { width: var(--face); height: var(--face); }
    .info :global(.follow) { padding-inline: var(--space-4); font-size: var(--text-md); }
    .info :global(.play) { min-height: var(--target-big); padding-inline: var(--play-pad); margin-top: var(--feed-small); font-size: var(--play-text); }
  }
</style>
