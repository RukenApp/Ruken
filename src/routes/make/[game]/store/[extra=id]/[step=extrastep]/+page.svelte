<script lang="ts">
  import { ExtraQuestion } from "../../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<ExtraQuestion {...data} />{/key}
