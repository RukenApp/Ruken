<script lang="ts">
  import News from "../../../features/pages/company/News.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";

  const { news: w } = pickCompanyWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.intro} path="/news" />
<News />
