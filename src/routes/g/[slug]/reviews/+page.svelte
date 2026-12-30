<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { ReviewShell } from "../../../../features/reviews/reviews.browser.ts";
  import { pickReviewWords } from "../../../../lib/words/reviews/index.ts";
  import Toast from "../../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../../lib/ui/words.ts";
  import ReviewsSlot from "../ReviewsSlot.svelte";
  import type { PageProps } from "./$types";
  let { params, data }: PageProps = $props();
  const w = pickReviewWords(getWords().locale);
  const fromPlay = $derived(Boolean(page.state?.fromPlay) || page.url.searchParams.has("fromPlay"));
</script>

{#if data.game.state === "ready"}
  <ReviewShell
    look={data.game.look}
    name={data.game.name}
    heading={w.count(data.reviews.score.count)}
    {fromPlay}
    onback={() => goto(resolve("/g/[slug]", params))}
    onkeep={() => goto(resolve("/play/[slug]", params))}
  >
    <ReviewsSlot full {fromPlay} />
    {#if data.notice}<Toast message={data.notice} />{/if}
  </ReviewShell>
{/if}
