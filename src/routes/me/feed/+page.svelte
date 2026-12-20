<script lang="ts">
  import { YourFeed } from "../../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<YourFeed {...data.screen} />
