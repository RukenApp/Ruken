<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { ReviewsTile, type Summary } from "../../../features/reviews/reviews.browser.ts";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickReviewWords } from "../../../lib/words/reviews/index.ts";

  let { full = false, fromPlay = false }: { full?: boolean; fromPlay?: boolean } = $props();
  const w = pickReviewWords(getWords().locale);
  const data = $derived(page.data.reviews as Summary | null);
  const params = $derived({ slug: page.params.slug! });
  let notice = $state("");
  function signin() {
    // Only the query string is appended to the resolved local path.
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(resolve("/sign-in") + "?next=" + encodeURIComponent(page.url.pathname));
  }
</script>
<ReviewsTile {data} {full} soon={!!page.data.soon} onsignin={signin} retry={invalidateAll}
  onall={() => goto(resolve("/g/[slug]/reviews", params))}
  onwrite={() => goto(resolve("/g/[slug]/reviews/write", params), { state: { fromPlay } })}
  ondeleted={() => { notice = w.deleted; void invalidateAll(); }} />
{#if notice}<Toast message={notice} ongone={() => notice = ""} />{/if}
