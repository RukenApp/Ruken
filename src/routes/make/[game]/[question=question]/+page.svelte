<script lang="ts">
  import { QuestionScreen } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}
  <QuestionScreen {...data} />
{/key}
