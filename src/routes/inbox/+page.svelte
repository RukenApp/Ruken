<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import {
    InboxScreen,
    afterVisiblePaint,
    markInboxSeen,
    type InboxFilter,
  } from "../../features/inbox/inbox.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  // Filters reuse this page. Mark only the first successful read, even after a retry.
  let marked = false;
  $effect(() => {
    const asOf = data.inbox?.asOf;
    if (!marked && asOf)
      return afterVisiblePaint(async () => {
        marked = true;
        if (await markInboxSeen(asOf)) await invalidate("inbox:new");
      });
  });
  function change(filter: InboxFilter) {
    return goto(resolve(filter === "everything" ? "/inbox" : `/inbox?show=${filter}`));
  }
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
<InboxScreen
  state={data.state}
  filter={data.filter}
  inbox={data.inbox}
  onfilter={change}
  onback={() => goto(resolve("/feed"))}
  onalerts={() => location.assign("/inbox/alerts")}
  onretry={() => invalidate("inbox:rows")}
/>
