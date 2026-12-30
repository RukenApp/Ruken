<!-- Linktree, studio.html#cpool -->
<script lang="ts">
  import { CreatorPool } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../../lib/words/money/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyWords(getWords().locale).pool.title}</title></svelte:head>
<CreatorPool page={data.page} paid={data.paid} percents={data.percents} splits={data.splits} />
