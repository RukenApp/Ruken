<script lang="ts">
  import { LinkRooms } from "../../../../features/profiles/profiles.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<LinkRooms links={data.profile.links} />
