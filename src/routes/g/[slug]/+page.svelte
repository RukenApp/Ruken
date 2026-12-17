<script lang="ts">
  import { FeedScreen } from "../../../features/feed/feed.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.first}<FeedScreen {data} tab="fresh" />{/key}
