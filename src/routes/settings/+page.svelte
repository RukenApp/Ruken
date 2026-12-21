<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { pickedVideoQuality } from "../../lib/files/video-quality.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { settingsScreen } from "../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const studio = $derived(pickMakerWords(data.languages).studio);
  const video = $derived(pickPeopleWords(data.languages).video);
  function visit(path: string) {
    // Keep a storage-disabled visit alive between the choice, Settings and playback.
    if (path === "/settings/video") void goto(resolve("/settings/[section]", { section: "video" }));
    else if (path === "/feed") void goto(resolve("/feed"));
    else location.assign(path);
  }
</script>

{#await settingsScreen() then screen}
  {#key data.settings}
    <screen.default settings={data.settings} games={data.games} gamesLabel={data.games ? studio.mine : studio.add}
      {visit} videoLabel={video.title} videoValue={video[pickedVideoQuality()]} kept={data.kept} />
  {/key}
{/await}
