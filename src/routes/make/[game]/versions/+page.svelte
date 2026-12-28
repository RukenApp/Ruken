<script lang="ts">
  import { VersionsRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<VersionsRoom {...data} />{/key}
