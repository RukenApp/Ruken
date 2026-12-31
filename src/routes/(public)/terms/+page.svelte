<!-- Linktree reading page, site.html #terms. -->
<script lang="ts">
  import LongRead from "../../../features/pages/LongRead.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { termsSections } from "../../../features/pages/long-read.ts";
  import { TERMS_CHANGED } from "../../../features/pages/changed.ts";
  import { pickLegalWords } from "../../../lib/words/legal/index.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { makeFormat } from "../../../lib/words/format.ts";

  const words = pickLegalWords(getWords().locale);
  const copy = words.terms;
  const changed = makeFormat({ language: words.locale }).date(TERMS_CHANGED);
</script>

<PageHead title={copy.title} description={copy.short[0]} path="/terms" />
<LongRead
  lang={words.locale}
  title={copy.title}
  {changed}
  short={copy.short}
  parts={termsSections(words)}
  intro={copy.intro}
/>
