<script lang="ts">
  import text from "../../lib/ui/fonts/schibsted-grotesk-latin-400-normal.woff2?url";
  import display from "../../lib/ui/fonts/young-serif-latin-400-normal.woff2?url";
  import { page } from "$app/state";
  import PublicFrame from "../../features/pages/frame/PublicFrame.svelte";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<!-- These pages show before their script comes, so the letters come first and no line moves when they do. -->
<svelte:head>
  {#each [display, text] as href (href)}<link rel="preload" as="font" type="font/woff2" crossorigin="anonymous" {href} />{/each}
</svelte:head>

<PublicFrame path={page.url.pathname} signedIn={page.data.signedIn === true}>{@render children()}</PublicFrame>
