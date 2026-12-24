<script lang="ts">
  import { OwnedScreen } from "../../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<OwnedScreen {...data.screen} />
