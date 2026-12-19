<script lang="ts">
  import { UpdatePost } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<UpdatePost {...data} />{/key}
