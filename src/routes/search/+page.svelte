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
  const peopleWords = pickPeopleWords(locale).search;
  const actions = pickActionWords(locale);
  const people = $derived.by(() => {
    // Makers are found signed out too, and Follow then asks to sign in first.
    const commands = pageCommands(
      "/search?q=" + encodeURIComponent(data.query),
      !!data.signedIn,
      actions.failed,
      data.using,
    );
    const follows = new Map(
      [...(data.found?.makers ?? []), ...(data.found?.members ?? [])].flatMap(({ handle, name, following }) =>
        following === undefined
          ? []
          : [
              [
                handle,
                commands.toggle(
                  handle,
                  following,
                  (id, on) => followMaker(handle, id, on),
                  actions.unfollowed(name),
                  data.using ? actions.as.follow(data.using.name) : undefined,
                ),
              ] as const,
            ],
      ),
    );
    return { commands, follows };
  });

  function search(query: string) {
    return goto(resolve(query ? `/search?q=${encodeURIComponent(query)}` : "/search"), {
      replace: true,
      reset: false,
      refreshAll: query === data.query,
    });
  }
</script>

<svelte:head><title>{data.title}</title></svelte:head>
<PageFeedback commands={people.commands} />
<SearchPage
  signIn={peopleWords.signIn}
  madeGames={peopleWords.games}
  follows={people.follows}
  onperson={handle => {
    const path = resolve("/@" + handle);
    frame.onTheWay(path);
    return goto(path);
  }}
  onback={frame.back}
  query={data.query}
  found={data.found}
  browse={data.browse}
  played={data.played}
  longest={data.longest}
  onsearch={search}
/>
