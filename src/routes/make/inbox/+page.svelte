<script lang="ts">
  import { SvelteSet } from "svelte/reactivity";
  import { goto, invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { StudioInbox } from "../../../features/studio/studio.browser.ts";
  import { afterVisiblePaint, markInboxSeen } from "../../../features/inbox/inbox.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const marked = new SvelteSet<string>();
  $effect(() => {
    // What didn't load and may load the next time wasn't seen, so it is still new then. What never will doesn't keep the rest new.
    // Someone who can edit reads it beside the Owners, whose news stays new until one of them has seen it.
    const at = data.moneyCanPass || data.edits ? undefined : data.inbox?.asOf;
    if (at && !marked.has(at))
      return afterVisiblePaint(() => {
        marked.add(at);
        void markInboxSeen(at, data.as);
      });
  });
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
<StudioInbox
  inbox={data.inbox}
  money={data.money}
  moneyFailed={data.moneyFailed}
  show={data.show}
  onretry={() => invalidate("studio:inbox")}
  onfilter={show => goto(resolve(`/make/inbox?show=${show}${data.keep.replace("?", "&")}`))}
/>
