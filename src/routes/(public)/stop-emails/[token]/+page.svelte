<script lang="ts">
  import PageHead from "../../../../features/pages/PageHead.svelte";
  import StopEmails from "../../../../features/pages/StopEmails.svelte";
  import { stopEmails } from "../../../../features/notices/notices.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickPlayerNewsWords } from "../../../../lib/words/playernews/index.ts";
  import type { PageProps } from "./$types";

  let { data, params }: PageProps = $props();
  const w = pickPlayerNewsWords(getWords().locale).stop;
</script>

<PageHead title={w.title} description={w.still} path="/stop-emails" />
<StopEmails side={data.side} stop={() => stopEmails(params.token)} />
