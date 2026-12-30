<script lang="ts">
  import { StudioHome } from "../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<StudioHome
  inboxCount={data.inboxCount}
  count={data.count}
  name={data.name}
  picture={data.picture}
  money={data.money}
  creator={data.creator}
  looks={data.looks}
  studios={data.studios}
  notices={data.notices}
/>
