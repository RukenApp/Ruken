<!-- Linktree, studio.html#shares -->
<script lang="ts">
  import { SharesPage } from "../../../../features/studio/studio.browser.ts";
  import { pickMoneyWords } from "../../../../lib/words/money/index.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>
<svelte:head><title>{pickMoneyWords(getWords().locale).shares.edit.title}</title></svelte:head>
<SharesPage {...data.form} paid={data.paid} />
