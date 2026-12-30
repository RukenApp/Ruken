<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { TalkShell, TalkList } from "../../../../features/talks/talks.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
</script>

<TalkShell
  look={data.game.state === "ready" ? data.game.look : null}
  name={data.name}
  onback={() => goto(resolve("/g/[slug]", params))}
>
  {#key data.list}
    <TalkList
      name={data.name}
      list={data.list}
      sort={data.sort}
      now={data.now}
      slug={params.slug}
      deleted={page.url.searchParams.has("deleted")}
      onstart={() => goto(resolve("/g/[slug]/talks/new", params))}
      onopen={talk => goto(resolve("/g/[slug]/talks/[talk=id]", { ...params, talk }))}
      onsort={sort => goto(resolve(`/g/[slug]/talks?sort=${sort}`, params))}
    />
  {/key}
</TalkShell>
