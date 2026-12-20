<script lang="ts">
  import { TalksRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<TalksRoom {...data} />{/key}
