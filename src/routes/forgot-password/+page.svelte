<script lang="ts">
  import { FeedScreen } from "../../features/feed/feed.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<FeedScreen data={{ first: data.first }} tab="fresh" />
