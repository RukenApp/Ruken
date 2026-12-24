<script lang="ts">
  import { setContext } from "svelte";
  import { PlayCard } from "../features/play/play.browser.ts";
  import { loadReviewsGlance, type Summary } from "../features/reviews/reviews.browser.ts";

  let { data, initial }: { data: Summary; initial: "open" | "reviews" } = $props();
  const noop = () => {};
  const game = { id: "orbit", slug: "orbit-hop", name: "Orbit Hop", maker: "Pixel Fern", clips: [] };
  setContext("play-reviews", { body: glance, line: () => "3.7 · 3 reviews" });
</script>
{#snippet glance(onback: () => void, onkeep: () => void)}
  {#await loadReviewsGlance() then ReviewsGlance}
    <ReviewsGlance {data} {onback} {onkeep} onall={noop} />
  {/await}
{/snippet}
<PlayCard {game} {initial} side="left" ready muted={false} offline={false} full={false} canFull
  onfull={noop} onmute={noop} onkeep={noop} onback={noop} onrestart={noop} />
