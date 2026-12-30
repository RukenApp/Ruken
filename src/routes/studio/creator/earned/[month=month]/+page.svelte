<!-- Xbox Game Pass, studio.html#c-stmt -->
<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { EarnedMonth } from "../../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../../../lib/words/money/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const w = pickMoneyWords(getWords().locale);
  const reload = () => invalidate("studio:earned");
</script>

<svelte:head><title>{w.earned.title}</title></svelte:head>
{#key data.page?.id}<EarnedMonth page={data.page} onretry={reload} onasked={reload} />{/key}
