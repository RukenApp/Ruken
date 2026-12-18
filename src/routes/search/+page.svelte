<script lang="ts">
  import { getContext } from "svelte";
  import { FRAME, type FrameContext } from "../../features/shell/connection.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { SearchPage } from "../../features/feed/feed.browser.ts";
  import type { PageProps } from "./$types";

  const frame = getContext<FrameContext>(FRAME);
  let { data }: PageProps = $props();

  function search(query: string) {
    return goto(resolve(query ? `/search?q=${encodeURIComponent(query)}` : "/search"), {
      replace: true, reset: false, refreshAll: query === data.query,
    });
  }
</script>

<svelte:head><title>{data.title}</title></svelte:head>
<SearchPage onback={frame.back} query={data.query} found={data.found} longest={data.longest} onsearch={search}
  onaccount={(path) => goto(resolve(`${path}?next=${encodeURIComponent(location.pathname + location.search)}`))} />
