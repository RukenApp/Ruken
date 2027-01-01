<script lang="ts">
  import { DidPage } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickUsingWords } from "../../../../lib/words/using/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { did } = pickUsingWords(getWords().locale);
</script>

<svelte:head><title>{did.title}</title></svelte:head>
{#key data}<DidPage {...data} />{/key}
