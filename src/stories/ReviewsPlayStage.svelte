<script lang="ts">
  import { setContext } from "svelte";
  import { PlayCard } from "../features/play/play.browser.ts";
  import { loadReviewsGlance, type Summary } from "../features/reviews/reviews.browser.ts";

  let { data, initial, startWriting }: { data: Summary; initial: "open" | "reviews"; startWriting?: boolean } =
    $props();
  const noop = () => {};
  const game = {
    id: "orbit",
    slug: "orbit-hop",
    name: "Orbit Hop",
    maker: "Pixel Fern",
    makerPhoto: null,
    controls: [],
    clips: [],
  };
  setContext("play-reviews", { body: glance, line: () => "3.7 · 3 reviews", short: () => "3.7 · 3" });
</script>

{#snippet glance(onback: () => void, onkeep: () => void)}
  {#await loadReviewsGlance() then ReviewsGlance}
    <ReviewsGlance {data} {onback} {onkeep} onall={noop} {startWriting} />
  {/await}
{/snippet}
<PlayCard
  {game}
  {initial}
  side="left"
  ready
  muted={false}
  offline={false}
  full={false}
  canFull
  onfull={noop}
  onmute={noop}
  onkeep={noop}
  onback={noop}
  onrestart={noop}
/>
