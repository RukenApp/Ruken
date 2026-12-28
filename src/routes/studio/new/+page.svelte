<script lang="ts">
  import { StartStudio } from "../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickStudiosWords(getWords().locale);
</script>

<svelte:head><title>{w.start.title}</title></svelte:head>
<StartStudio adult={data.adult} />
