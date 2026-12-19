<script lang="ts">
  import { MakerPageScreen } from "../../features/profiles/profiles.browser.ts";
  import PageColours from "../../lib/ui/PageColours.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.profile.name} @{data.profile.handle}</title></svelte:head>
{#key data.profile}
  <PageColours look={data.profile.look}>
    <MakerPageScreen profile={data.profile} languages={data.languages} />
  </PageColours>
{/key}
