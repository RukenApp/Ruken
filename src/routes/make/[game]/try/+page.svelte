<script lang="ts">
  import { TryFirst } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<TryFirst {...data} />
