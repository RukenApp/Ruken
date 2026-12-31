<script lang="ts">
  import Access from "../../../features/pages/contact/Access.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";

  const w = pickContactWords(getWords().locale).access;
</script>

<PageHead title={w.title} description={w.description} path="/accessibility" />
<Access />
