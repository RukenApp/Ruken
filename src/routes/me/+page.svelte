<script lang="ts">
  import { YouScreen } from "../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<YouScreen {...data.screen} />
