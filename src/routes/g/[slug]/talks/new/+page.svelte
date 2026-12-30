<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { TalkShell, TalkForm } from "../../../../../features/talks/talks.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
</script>

<TalkShell
  look={data.game.state === "ready" ? data.game.look : null}
  name={data.name}
  onback={() => goto(resolve("/g/[slug]/talks", params))}
>
  <TalkForm
    slug={params.slug}
    name={data.name}
    access={data.access}
    onsignin={() => goto(resolve(`/sign-in?next=${encodeURIComponent(page.url.pathname)}`))}
    onsaved={talk =>
      goto(resolve("/g/[slug]/talks/[talk=id]?posted", { ...params, talk }), { replace: true, invalidateAll: true })}
  />
</TalkShell>
