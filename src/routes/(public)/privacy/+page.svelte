<!-- Linktree reading page, site.html #privacy. -->
<script lang="ts">
  import LongRead from "../../features/pages/LongRead.svelte";
  import PageHead from "../../features/pages/PageHead.svelte";
  import SiteFoot from "../../features/pages/SiteFoot.svelte";
  import { privacyParts } from "../../features/pages/long-read.ts";
  import { PRIVACY_CHANGED } from "../../features/pages/changed.ts";
  import { pickLegalWords } from "../../lib/words/legal/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { LAWYER_READ } from "../../features/pages/legal/signed.ts";

  const words = pickLegalWords(getWords().locale);
  const copy = words.privacy;
  const changed = makeFormat({ language: words.locale }).date(PRIVACY_CHANGED);
</script>

<PageHead title={copy.title} description={copy.short[0]} path="/privacy" />
<LongRead title={copy.title} {changed} short={copy.short} parts={privacyParts(words)} draft={LAWYER_READ ? undefined : copy.draft}>
  {#snippet footer()}<SiteFoot />{/snippet}
</LongRead>
