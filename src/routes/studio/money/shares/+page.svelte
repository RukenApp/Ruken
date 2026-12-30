<!-- Linktree, studio.html#shares -->
<script lang="ts">
  import { SharesPage } from "../../../../features/studio/studio.browser.ts";
  import { pickMoneyPageWords } from "../../../../lib/words/moneypages/index.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyPageWords(getWords().locale).shares.edit.title}</title></svelte:head>
<SharesPage {...data.form} paid={data.paid} />
