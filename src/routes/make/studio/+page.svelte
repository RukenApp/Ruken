<script lang="ts">
  import { StudioRooms } from "../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.name}</title></svelte:head>
<StudioRooms {...data} />
