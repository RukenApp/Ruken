<script lang="ts">
  import { page } from "$app/state";
  import { FeedScreen, type FirstPage } from "../../features/feed/feed.browser.ts";
  import type { LayoutProps } from "./$types";
  let { children }: LayoutProps = $props();
  let feed = $state.raw<FeedScreen>();
  export const snapshot = {
    capture: () => feed?.capture(),
    restore: (saved?: ReturnType<FeedScreen["capture"]>) => feed?.restore(saved),
  };
</script>

<!-- Another account starts a feed of its own, so no heart or follow of the last one stays. -->
{#key page.data.using?.id}
  <FeedScreen
    bind:this={feed}
    data={page.data as FirstPage}
    tab={page.route.id === "/feed/followed" ? "followed" : page.route.id === "/feed/your-turn" ? "your-turn" : "fresh"}
  />
{/key}
{@render children()}
