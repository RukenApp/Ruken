<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { SetUp } from "../../../features/staff/staff.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { pickSiteWords } from "../../../lib/words/site/index.ts";
  import { pickStoreWords } from "../../../lib/words/store/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { locale } = getWords(),
    closed = {
      ...pickSiteWords(locale).closed,
      buying: pickStoreWords(locale).paused,
      payouts: pickMoneyWords(locale).page.paused,
    };
</script>

<SetUp view={data.view} {closed} onagain={invalidateAll} />
