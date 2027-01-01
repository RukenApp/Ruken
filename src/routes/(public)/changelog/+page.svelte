<script lang="ts">
  import Changelog from "../../../features/pages/changelog/Changelog.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickChangelogWords } from "../../../lib/words/changelog/index.ts";

  const w = pickChangelogWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.intro} path="/changelog" />
<Changelog />
