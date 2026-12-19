<script lang="ts">
  import { GamePageRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<GamePageRoom {...data} />{/key}
