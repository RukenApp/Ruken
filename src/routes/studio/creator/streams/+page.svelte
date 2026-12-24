<script lang="ts">
  import { StreamsPage } from "../../../../features/creators/creators.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}
  <StreamsPage channels={data.channels} adult={data.adult} answer={data.answer} stopped={data.stopped} />
{/key}
