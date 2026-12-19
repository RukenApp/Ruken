<script lang="ts">
  import { page } from "$app/state";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerWords } from "../../../lib/words/maker/index.ts";
  const w = pickMakerWords(getWords().locale);
</script>

<h1 data-state="failed">{page.status === 404 ? w.questions.missing : w.studio.failed}</h1>
