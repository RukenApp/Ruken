<script lang="ts">
  import { CheckList } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<CheckList {...data} />{/key}
