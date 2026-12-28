<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { HelpersPage } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickHelperWords } from "../../../../lib/words/helpers/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { page } = pickHelperWords(getWords().locale);
</script>

<svelte:head><title>{page.title}</title></svelte:head>
<HelpersPage {...data} reload={() => invalidate("studio:keys")} />
