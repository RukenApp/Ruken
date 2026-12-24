<script lang="ts">
  import { StoreRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<StoreRoom {...data} />
