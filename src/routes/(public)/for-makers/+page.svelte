<script lang="ts">
  import ForMakers from "../../../features/pages/makerpages/ForMakers.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { makers: w } = pickMakerPagesWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/for-makers" />
<ForMakers notes={data.notes} fans={data.fans} />
