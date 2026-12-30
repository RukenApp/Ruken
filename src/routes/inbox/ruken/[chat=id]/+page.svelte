<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { RukenChat } from "../../../../features/helpchat/helpchat.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.title}</title><meta name="robots" content="noindex" /></svelte:head>
{#key data.chat?.id}
  <RukenChat
    chat={data.chat}
    failed={data.failed}
    now={data.now}
    onback={() => goto(resolve("/inbox"))}
    onrefresh={invalidateAll}
    onnew={() => goto(resolve("/inbox/ruken"))}
    onchat={id => goto(resolve("/inbox/ruken/[chat=id]", { chat: id }), { replaceState: true })}
  />
{/key}
