<script lang="ts">
  import { settingsScreen } from "../../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#await settingsScreen() then screen}
  {#key data.settings}
    <screen.default settings={data.settings} section={data.section} />
  {/key}
{/await}
