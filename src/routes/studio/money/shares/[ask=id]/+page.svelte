<!-- Linktree, studio.html#sharesyes -->
<script lang="ts">
  import { ShareAskPage } from "../../../../../features/studio/studio.browser.ts";
  import { pickMoneyPageWords } from "../../../../../lib/words/moneypages/index.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMoneyPageWords(getWords().locale).shares.edit.title}</title></svelte:head>
{#key data.ask.id}<ShareAskPage
    ask={data.ask}
    pool={data.pool}
    begun={data.begun}
    paid={data.paid}
    open={data.open}
  />{/key}
