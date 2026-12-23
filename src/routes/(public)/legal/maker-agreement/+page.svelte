<script lang="ts">
  import PageHead from "../../../../features/pages/PageHead.svelte";
  import { MakerDeal } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickMakerWords } from "../../../../lib/words/maker/index.ts";

  const { studio: w } = pickMakerWords(getWords().locale);
</script>

<PageHead title={w.deal} description={w.points[0]} path="/legal/maker-agreement" />
<MakerDeal />
