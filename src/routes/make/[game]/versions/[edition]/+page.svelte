<script lang="ts">
  import { EditionScreen } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<EditionScreen {...data} />{/key}
