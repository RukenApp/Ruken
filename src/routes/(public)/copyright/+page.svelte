<script lang="ts">
  import Copying from "../../../features/pages/contact/Copying.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";

  const w = pickContactWords(getWords().locale).copyright;
</script>

<PageHead title={w.title} description={w.description} path="/copyright" />
<Copying />
