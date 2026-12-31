<script lang="ts">
  import Licenses from "../../../features/pages/company/Licenses.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";

  const { licenses: w } = pickCompanyWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/licenses" />
<Licenses />
