<!-- Linktree, studio.html#splitview -->
<script lang="ts">
  import { SplitPage } from "../../../features/money/money.browser.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyPageWords(getWords().locale).split.title(data.split.studio)}</title></svelte:head>
<SplitPage
  handle={data.handle}
  split={data.split}
  extraPercent={data.extraPercent}
  paid={data.paid}
  fans={data.fans}
  pool={data.pool}
/>
