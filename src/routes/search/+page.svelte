<script lang="ts">
  import { getContext } from "svelte";
  import { FRAME, type FrameContext } from "../../features/shell/connection.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickActionWords } from "../../lib/words/actions/index.ts";
  import { followMaker } from "../../features/actions/actions.browser.ts";
  import { pageCommands } from "../page-actions.svelte.ts";
  import PageFeedback from "../PageFeedback.svelte";
  import { SearchPage } from "../../features/feed/feed.browser.ts";
  import type { PageProps } from "./$types";

  const frame = getContext<FrameContext>(FRAME);
  let { data }: PageProps = $props();

  const locale = getWords().locale;
  const actions = pickActionWords(locale);
  const people = $derived.by(() => {
    const commands = pageCommands("/search?q=" + encodeURIComponent(data.query), true, actions.failed);
    const follows = new Map((data.found?.members ?? []).map(({ handle, name, following }) =>
      [handle, commands.toggle(handle, following, (id, on) => followMaker(handle, id, on), actions.unfollowed(name))]));
    return { commands, follows };
  });

  function search(query: string) {
    return goto(resolve(query ? `/search?q=${encodeURIComponent(query)}` : "/search"), {
      replace: true, reset: false, refreshAll: query === data.query,
    });
  }
</script>

<svelte:head><title>{data.title}</title></svelte:head>
<PageFeedback commands={people.commands} />
<SearchPage signIn={pickPeopleWords(locale).search.signIn} follows={people.follows}
  onperson={(handle) => goto(resolve("/@" + handle))} onback={frame.back} query={data.query} found={data.found} longest={data.longest} onsearch={search}
  onaccount={(path) => goto(resolve(`${path}?next=${encodeURIComponent(location.pathname + location.search)}`))} />
