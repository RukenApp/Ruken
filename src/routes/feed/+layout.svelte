<script lang="ts">
  import { page } from "$app/state";
  import { FeedScreen, type FirstPage } from "../../features/feed/feed.browser.ts";
  import type { LayoutProps } from "./$types";
  let { children }: LayoutProps = $props();
  let feed: FeedScreen;
  export const snapshot = {
    capture: () => feed.capture(),
    restore: (saved?: ReturnType<FeedScreen["capture"]>) => feed.restore(saved),
  };
</script>

<FeedScreen
  bind:this={feed}
  data={page.data as FirstPage}
  tab={page.route.id === "/feed/followed" ? "followed" : page.route.id === "/feed/your-turn" ? "your-turn" : "fresh"}
/>
{@render children()}
