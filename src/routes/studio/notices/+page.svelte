<script lang="ts">
  import { NoticesPage } from "../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickNoticesWords } from "../../../lib/words/notices/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickNoticesWords(getWords().locale);
</script>

<svelte:head><title>{w.title}</title><meta name="robots" content="noindex" /></svelte:head>
<NoticesPage choices={data.choices} />
