<script lang="ts">
  import { MarkList } from "../../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<MarkList {...data.screen} />
