<script lang="ts">
  import { JoinStudio } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../../lib/words/studios/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickStudiosWords(getWords().locale);
</script>

<svelte:head>
  <title>{data.invitation ? w.join.title(data.invitation.by, data.invitation.studio) : w.join.gone}</title>
</svelte:head>
<JoinStudio invitation={data.invitation} />
