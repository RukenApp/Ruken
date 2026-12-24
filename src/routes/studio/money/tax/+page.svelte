<!-- Linktree, studio.html#tax -->
<script lang="ts">
  import { TaxPage } from "../../../../features/studio/studio.browser.ts";
  import { pickMoneyWords } from "../../../../lib/words/money/index.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>
<svelte:head><title>{pickMoneyWords(getWords().locale).tax.title}</title></svelte:head>
<TaxPage form={data.form} home={data.home} />
