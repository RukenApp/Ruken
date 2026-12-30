<!-- Linktree, studio.html#bringfan -->
<script lang="ts">
  import { page } from "$app/state";
  import { FansPage } from "../../../../features/studio/studio.browser.ts";
  import { pickMoneyWords } from "../../../../lib/words/money/index.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyWords(getWords().locale).fans.title}</title></svelte:head>
<FansPage fans={data.fans} paid={data.paid} origin={page.url.origin} />
