<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { MoneyPage } from "../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let trying = $state(false);
  async function retry() {
    trying = true;
    await invalidate("studio:money");
    trying = false;
  }
</script>

<svelte:head><title>{pickMoneyWords(getWords().locale).title}</title></svelte:head>
<MoneyPage
  page={data.page}
  pay={data.on ? "/studio/money/pay" : ""}
  open={data.open}
  fans={data.fans}
  pools={data.pools}
  {trying}
  onretry={retry}
  onasked={() => invalidate("studio:money")}
/>
