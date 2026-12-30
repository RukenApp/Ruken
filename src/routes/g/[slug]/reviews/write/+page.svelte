<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { ReviewShell } from "../../../../../features/reviews/reviews.browser.ts";
  import { pickReviewWords } from "../../../../../lib/words/reviews/index.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import { ReviewForm } from "../../../../../features/reviews/reviews.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
  const w = pickReviewWords(getWords().locale);
  const fromPlay = $derived(Boolean(page.state?.fromPlay) || page.url.searchParams.has("fromPlay"));
  function back(message?: string) {
    // Only the query string is appended to the resolved local path.
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(resolve("/g/[slug]/reviews", params) + (message ? "?notice=" + encodeURIComponent(message) : ""), {
      replace: true,
      state: { fromPlay },
    });
  }
</script>

{#if data.game.state === "ready"}
  <ReviewShell
    look={data.game.look}
    name={data.game.name}
    heading={data.reviews.mine ? w.change : w.write}
    {fromPlay}
    onback={() => back()}
    onkeep={() => goto(resolve("/play/[slug]", params))}
  >
    {#key data.reviews.slug}<ReviewForm data={data.reviews} ondone={back} />{/key}
  </ReviewShell>
{/if}
