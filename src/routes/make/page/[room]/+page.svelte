<script lang="ts">
  import { PageRoom } from "../../../../features/profiles/profiles.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#key data.room}
  <PageRoom profile={data.profile} room={data.room} themes={data.themes} game={data.game} fans={data.fans} />
{/key}
