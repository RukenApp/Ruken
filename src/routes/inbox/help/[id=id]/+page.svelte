<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { HelpThread } from "../../../../features/gethelp/gethelp.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
{#key data.thread?.id}
  <HelpThread
    now={data.now}
    thread={data.thread}
    aiChecks={data.aiChecks}
    chat={data.chat}
    onback={() => goto(resolve("/inbox"))}
    onrefresh={invalidateAll}
    onthread={id => goto(resolve("/inbox/help/[id=id]", { id }))}
  />
{/key}
