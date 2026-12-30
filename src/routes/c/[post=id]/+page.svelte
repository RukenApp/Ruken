<script lang="ts">
  import { FeedScreen } from "../../../features/feed/feed.browser.ts";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
  let feed: FeedScreen | undefined = $state();
  export const snapshot = {
    capture: () => feed?.capture(),
    restore: (saved?: ReturnType<FeedScreen["capture"]>) => feed?.restore(saved),
  };
</script>

<PageHead
  title={data.preview.name}
  description={data.preview.line}
  path="/c/{params.post}"
  image={data.preview.picture ?? undefined}
/>
{#key params.post}<FeedScreen
    bind:this={feed}
    data={{ first: data.first, unseenLabel: data.unseenLabel }}
    tab="fresh"
  />{/key}
