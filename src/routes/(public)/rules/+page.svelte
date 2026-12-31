<!-- Linktree reading page, site.html #terms. -->
<script lang="ts">
  import LongRead from "../../../features/pages/LongRead.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { RULES_CHANGED, rulesParts } from "../../../features/pages/rules.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";
  import { pickRulesWords } from "../../../lib/words/rules/index.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { makeFormat } from "../../../lib/words/format.ts";

  const words = pickRulesWords(getWords().locale);
  const changed = makeFormat({ language: words.locale }).date(RULES_CHANGED);
</script>

<PageHead title={words.title} description={words.description} path="/rules" />
<LongRead
  lang={words.locale}
  title={words.title}
  {changed}
  short={words.short}
  parts={rulesParts(words, pickContactWords(words.locale))}
/>
