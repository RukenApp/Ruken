<script lang="ts">
  import { page } from "$app/state";
  import { CreatorHome } from "../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../lib/words/creators/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { home } = pickCreatorsWords(getWords().locale);
</script>

<svelte:head><title>{home.title}</title></svelte:head>
{#if data.studio}<CreatorHome studio={data.studio} streams={data.streams} deleted={!!page.state.clipDeleted} />{/if}
