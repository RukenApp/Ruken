<script lang="ts">
  import Press from "../../../features/pages/company/Press.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { press: w } = pickCompanyWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.intro} path="/press" />
<Press colours={data.colours} />
