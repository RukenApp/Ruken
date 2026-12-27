<script lang="ts">
  import { StreamsPage } from "../../../../features/creators/creators.browser.ts";
  import RoomTop from "../../../../features/shell/RoomTop.svelte";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../../lib/words/creators/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { home } = pickCreatorsWords(getWords().locale);
</script>

<RoomTop href="/studio/creator" label={home.title} say={home.back} />
{#key data}
  <StreamsPage channels={data.channels} adult={data.adult} answer={data.answer} stopped={data.stopped} />
{/key}
