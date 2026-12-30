<!-- Linktree, studio.html#cashout -->
<script lang="ts">
  import { PayPage } from "../../../../features/studio/studio.browser.ts";
  import { pickMoneyPageWords } from "../../../../lib/words/moneypages/index.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyPageWords(getWords().locale).ways.title}</title></svelte:head>
<PayPage how={data.how} down={data.down} home={data.home} />
