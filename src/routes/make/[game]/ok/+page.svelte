<script lang="ts">
  import { OkChange } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<OkChange {...data} />
