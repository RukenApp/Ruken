<script lang="ts">
  import { ExtraQuestion } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<ExtraQuestion {...data} step="kind" extra={null} />
