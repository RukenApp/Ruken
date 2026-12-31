<script lang="ts">
  import { untrack } from "svelte";
  import { goto, invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import {
    InboxScreen,
    afterVisiblePaint,
    markInboxSeen,
    type InboxFilter,
  } from "../../features/inbox/inbox.browser.ts";
  import { followMaker } from "../../features/actions/actions.browser.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickActionWords } from "../../lib/words/actions/index.ts";
  import PageFeedback from "../PageFeedback.svelte";
  import { pageCommands } from "../page-actions.svelte.ts";
  import type { NoticeRow } from "../../features/inbox/inbox.browser.ts";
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
  const words = pickActionWords(getWords().locale);
  const account = $derived(data.using?.id);
  // One for each person, whatever row they are on, and all anew when the page is another account's. Reading the count again keeps them.
  const following = $derived.by(() => {
    void account;
    const using = untrack(() => data.using),
      commands = pageCommands("/inbox", true, words.failed, using),
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- Only a place to keep what each row made.
      people = new Map<string, ReturnType<typeof commands.toggle>>();
    function follow({ href, name, following }: NoticeRow) {
      const handle = href!.slice(2);
      let one = people.get(handle);
      if (!one)
        people.set(
          handle,
          (one = commands.toggle(
            handle,
            !!following,
            (id, on) => followMaker(handle, id, on),
            words.unfollowed(name ?? ""),
            using ? words.as.follow(using.name) : undefined,
          )),
        );
      return one;
    }
    return { commands, follow };
  });
  function change(filter: InboxFilter) {
    return goto(resolve(filter === "everything" ? "/inbox" : `/inbox?show=${filter}`));
  }
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
<PageFeedback commands={following.commands} />
<InboxScreen
  follow={following.follow}
  state={data.state}
  filter={data.filter}
  inbox={data.inbox}
  onfilter={change}
  onback={() => goto(resolve("/feed"))}
  onalerts={() => location.assign("/inbox/alerts")}
  onretry={() => invalidate("inbox:rows")}
/>
