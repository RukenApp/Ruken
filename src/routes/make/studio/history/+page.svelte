<script lang="ts">
  import { HistoryPage } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickHistoryWords } from "../../../../lib/words/history/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { page } = pickHistoryWords(getWords().locale);
</script>

<svelte:head><title>{page.title}</title></svelte:head>
{#key data}<HistoryPage {...data} />{/key}
