<script lang="ts">
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { settingsScreen } from "../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const studio = $derived(pickMakerWords(data.languages).studio);
</script>

{#await settingsScreen() then screen}
  {#key data.settings}
    <screen.default settings={data.settings} games={data.games} gamesLabel={data.games ? studio.mine : studio.add} kept={data.kept} />
  {/key}
{/await}
