<script lang="ts">
  import { StudioSwitch } from "../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickStudiosWords(getWords().locale);
</script>

<svelte:head><title>{w.switch.title}</title></svelte:head>
<StudioSwitch studios={data.studios} adult={data.adult} />
