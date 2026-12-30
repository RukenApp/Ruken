<script lang="ts">
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { TalksTile } from "../../../features/talks/talks.browser.ts";
  import type { PageData } from "./$types";
  import type { Go } from "./go.ts";
  let { go = goto }: { go?: Go } = $props();
  let list = $derived((page.data as PageData).talks);
</script>

{#if list}
  {@const slug = list.slug}
  <TalksTile
    {list}
    now={list.now}
    onstart={() => go(resolve("/g/[slug]/talks/new", { slug }))}
    onall={() => go(resolve("/g/[slug]/talks", { slug }))}
    onopen={talk => go(resolve("/g/[slug]/talks/[talk=id]", { slug, talk }))}
  />
{/if}
