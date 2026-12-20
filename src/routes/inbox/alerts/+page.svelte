<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { AlertsPage } from "../../../features/inbox/inbox.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
<AlertsPage alerts={data.alerts} onback={() => goto(resolve("/inbox"))} onsaved={() => invalidate("inbox:new")} />
