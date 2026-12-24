<script lang="ts">
  import { HelpAnswer } from "../../../../../features/gethelp/gethelp.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
{#key data.thread.id}<HelpAnswer thread={data.thread} now={data.now} aiChecks={data.aiChecks} />{/key}
