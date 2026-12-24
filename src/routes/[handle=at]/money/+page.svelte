<!-- Linktree, studio.html#splitview -->
<script lang="ts">
  import { SplitPage } from "../../../features/money/money.browser.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>
<svelte:head><title>{pickMoneyWords(getWords().locale).split.title(data.split.studio)}</title></svelte:head>
<SplitPage handle={data.handle} split={data.split} extraPercent={data.extraPercent} paid={data.paid} fans={data.fans} pool={data.pool} />
