<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { TalkShell, TalkForm } from "../../../../../../features/talks/talks.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
</script>

<TalkShell
  look={data.game.state === "ready" ? data.game.look : null}
  name={data.name}
  onback={() => goto(resolve("/g/[slug]/talks/[talk=id]", params))}
>
  <TalkForm
    slug={params.slug}
    name={data.name}
    access="rest"
    talk={data.talk}
    onsaved={() => goto(resolve("/g/[slug]/talks/[talk=id]", params), { replace: true, invalidateAll: true })}
  />
</TalkShell>
