<script lang="ts">
  import { NewVersion } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<NewVersion {...data} />{/key}
