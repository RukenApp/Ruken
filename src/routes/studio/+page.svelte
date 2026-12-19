<script lang="ts">
  import { StudioHome } from "../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<StudioHome count={data.count} name={data.name} />
