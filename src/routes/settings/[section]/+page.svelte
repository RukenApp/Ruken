<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { VideoQuality } from "../../../features/you/you.browser.ts";
  import { settingsScreen } from "../../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#if data.section === "video"}
  <VideoQuality onback={() => goto(resolve("/settings"))} onclose={() => goto(resolve("/feed"))} />
{:else}
  {#await settingsScreen() then screen}
    {#key data.settings}
      <screen.default settings={data.settings} section={data.section} />
    {/key}
  {/await}
{/if}
