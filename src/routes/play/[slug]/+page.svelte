<script lang="ts">
  import { setContext } from "svelte";
  import { ReviewsGlance, type Summary } from "../../../features/reviews/reviews.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickReviewWords } from "../../../lib/words/reviews/index.ts";
  import { goto, invalidateAll, preloadData } from "$app/navigation";
  import { page } from "$app/state";
  import { resolve } from "$app/paths";
  import { PlayScreen } from "../../../features/play/play.browser.ts";
  import { createReporter } from "../../../features/kit/kit.browser.ts";
  import { GrownUpGate } from "../../../features/games/games.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const w = pickReviewWords(getWords().locale);
  let score = $derived(data.score);
  const list = $derived(resolve("/g/[slug]/reviews", { slug: data.slug! }));
  async function refresh() {
    const response = await preloadData(list + "?pause=" + crypto.randomUUID());
    if (response.type !== "loaded" || !response.data.reviews) throw new Error();
    const result = response.data.reviews as Summary;
    score = result.score;
    return result;
  }
  setContext("play-reviews", { body: glance, line: () => score?.count
    ? [score.mean?.toFixed(1), w.count(score.count)].filter(Boolean).join(" · ") : w.none });
  const back = () => goto(resolve("/g/[slug]", { slug: data.slug! }), { replace: true });
  $effect(() => {
    if (data.gate?.initial !== "waiting") return;
    const poll = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(poll);
  });
</script>

{#snippet glance(onback: () => void, onkeep: () => void)}
  <ReviewsGlance {refresh} {onback} {onkeep}
    onall={() => goto(resolve("/g/[slug]/reviews", { slug: data.slug! }), { state: { fromPlay: true } })} />
{/snippet}
{#if data.gate}
  <GrownUpGate {...data.gate} onclose={back} onplay={() => invalidateAll()} />
{:else if data.play}
  {#key data.play.session.id}<PlayScreen {...data.play} reporter={createReporter} playFrom={page.state.playFrom} onback={back} />{/key}
{/if}
