<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { SetUp } from "../../../features/staff/staff.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickSiteWords } from "../../../lib/words/site/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { closed } = pickSiteWords(getWords().locale);
</script>

<SetUp view={data.view} {closed} onagain={invalidateAll} />
