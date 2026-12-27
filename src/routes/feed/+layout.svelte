<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { clipCounts, FeedScreen, type FirstPage } from "../../features/feed/feed.browser.ts";
  import type { LayoutProps } from "./$types";
  let { children }: LayoutProps = $props();
  let feed: FeedScreen;
  // Only once the feed is on screen, so counting never holds up a clip.
  onMount(() => { if (page.data.counts) void clipCounts().then(all => all.countClips(), () => {}); });
  export const snapshot = {
    capture: () => feed.capture(),
    restore: (saved?: ReturnType<FeedScreen["capture"]>) => feed.restore(saved),
  };
</script>

<FeedScreen bind:this={feed}
  data={page.data as FirstPage}
  tab={page.route.id === "/feed/followed" ? "followed" : page.route.id === "/feed/your-turn" ? "your-turn" : "fresh"}
/>
{@render children()}
