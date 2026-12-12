<!-- Privacy (spec slice 1, criterion 11; site.html #privacy): the short version, then each part, naming Sentry and
     PostHog among who we share with. -->
<script lang="ts">
  import LongRead from "../../features/pages/LongRead.svelte";
  import { PRIVACY_CHANGED } from "../../features/pages/changed.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";

  const words = getWords();
  const privacy = words.privacy;
  const parts = (["keep", "age", "share", "texts", "choices", "delete"] as const).map((id) => ({ id, ...privacy[id] }));
</script>

<svelte:head><title>{privacy.title}</title></svelte:head>

<LongRead title={privacy.title} changed={makeFormat({ language: words.locale }).date(PRIVACY_CHANGED)} short={privacy.short} {parts} />
