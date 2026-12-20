<script lang="ts">
  import { ReviewsRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<ReviewsRoom {...data} />{/key}
