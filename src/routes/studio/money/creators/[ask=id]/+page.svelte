<!-- Linktree, studio.html#cpool -->
<script lang="ts">
  import { PoolAskPage } from "../../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../../../lib/words/money/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyWords(getWords().locale).pool.title}</title></svelte:head>
{#key data.page.ask.id}<PoolAskPage page={data.page} paid={data.paid} opens={data.opens} />{/key}
