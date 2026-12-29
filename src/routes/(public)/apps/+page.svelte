<script lang="ts">
  import Apps from "../../../features/pages/apps/Apps.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickAppsWords } from "../../../lib/words/apps/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const w = pickAppsWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/apps" />
<Apps system={data.system} picked={data.picked} />
