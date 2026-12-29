<script lang="ts">
  import { page } from "$app/state";
  import PublicFrame from "../../features/pages/frame/PublicFrame.svelte";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<PublicFrame path={page.url.pathname} signedIn={page.data.signedIn === true}>{@render children()}</PublicFrame>
