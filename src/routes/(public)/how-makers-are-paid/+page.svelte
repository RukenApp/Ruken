<script lang="ts">
  import HowMakersArePaid from "../../../features/pages/makerpages/HowMakersArePaid.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";

  const { paid: w } = pickMakerPagesWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/how-makers-are-paid" />
<HowMakersArePaid />
