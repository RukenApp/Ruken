<!-- Linktree, studio.html#addpay -->
<script lang="ts">
  import { AddWay } from "../../../../../features/studio/studio.browser.ts";
  import { pickMoneyPageWords } from "../../../../../lib/words/moneypages/index.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyPageWords(getWords().locale).add.title}</title></svelte:head>
<AddWay wallet={data.wallet} network={data.network} stands={data.stands} home={data.home} />
