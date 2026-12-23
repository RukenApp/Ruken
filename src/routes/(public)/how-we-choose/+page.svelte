<script lang="ts">
  import HowWeChoose from "../../../features/pages/makerpages/HowWeChoose.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { choose: w } = pickMakerPagesWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/how-we-choose" />
<HowWeChoose notes={data.notes} />
