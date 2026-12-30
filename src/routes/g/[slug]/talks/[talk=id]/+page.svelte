<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { TalkShell, TalkThread } from "../../../../../features/talks/talks.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
</script>

<TalkShell
  look={data.game.state === "ready" ? data.game.look : null}
  name={data.name}
  onback={() => goto(resolve("/g/[slug]/talks", params))}
>
  {#snippet children(onlanguage)}
    {#key params.talk}
      <TalkThread
        talk={data.talk}
        replies={data.replies}
        maker={data.maker}
        access={data.access}
        now={data.now}
        link={page.url.origin + page.url.pathname}
        posted={page.url.searchParams.has("posted")}
        {onlanguage}
        onrefresh={invalidateAll}
        onsignin={() => goto(resolve(`/sign-in?next=${encodeURIComponent(page.url.pathname)}`))}
        onchange={() => goto(resolve("/g/[slug]/talks/[talk=id]/change", params))}
        ondelete={() => goto(resolve("/g/[slug]/talks?deleted", params), { replace: true, invalidateAll: true })}
      />
    {/key}
  {/snippet}
</TalkShell>
