<script lang="ts">
  import { ExtraScreen } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.extra.id}<ExtraScreen {...data} />{/key}
