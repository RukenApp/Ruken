<script lang="ts">
  import { page } from "$app/state";
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { PlaytestersRoom } from "../../../../features/playtest/playtest.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.room}
  <PlaytestersRoom
    initial={data.room}
    friends={data.friends}
    onchanged={invalidateAll}
    origin={page.url.origin}
    onback={() => goto(resolve("/g/[slug]", { slug: data.room.slug }))}
  />
{/key}
