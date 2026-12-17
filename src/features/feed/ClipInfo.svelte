<!-- Instagram Reels maker and caption, with Game Pass Play. -->
<script lang="ts">
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import type { FeedClip } from "./service.ts";
  let { item, press }: { item: Pick<FeedClip, "name" | "oneLine" | "maker">; press: (kind: string) => void } = $props();
</script>

<section class="info">
  {#if item.maker}
    <div>
      <Face name={item.maker.name} src={item.maker.photo ?? undefined} /><strong>{item.maker.name}</strong><FollowButton
        overClip
        onclick={() => press("follow")}
      />
    </div>
  {/if}
  <h1>{item.name}</h1>
  <p>{item.oneLine}</p>
  <PlayButton activateFirst overClip onclick={() => press("play")} />
</section>
<style>
  .info { display: flex; flex-direction: column; align-items: flex-start; gap: var(--feed-gap); text-shadow: var(--glass-ink); color: var(--chalk); }
  div { display: flex; align-items: center; gap: var(--feed-gap); max-width: 100%; }
  strong,
  h1,
  p { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  p { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; }
  h1 { font: var(--weight-text) var(--feed-title)/1.1 var(--font-display); }
  strong,
  p { font-size: var(--text-lg); }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    strong { font-size: var(--text-sm); }
    p { font-size: var(--text-md); }
    .info :global(.face) { width: var(--face-small); height: var(--face-small); }
    .info :global(.follow) { padding-inline: var(--space-3); font-size: var(--text-sm); }
    .info :global(.play) { min-height: var(--target); font-size: var(--text-lg); }
  }
  @media (orientation: landscape) and (max-height: 31.25rem) {
    p { display: none; }
  }
</style>
