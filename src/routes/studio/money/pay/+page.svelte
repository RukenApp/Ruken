<!-- Linktree, studio.html#cashout -->
<script lang="ts">
  import { PayPage } from "../../../../features/studio/studio.browser.ts";
  import { pickMoneyWords } from "../../../../lib/words/money/index.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>
<svelte:head><title>{pickMoneyWords(getWords().locale).ways.title}</title></svelte:head>
<PayPage how={data.how} down={data.down} home={data.home} />
