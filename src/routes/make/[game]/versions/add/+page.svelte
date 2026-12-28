<script lang="ts">
  import { EditionQuestion } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<EditionQuestion {...data} step="words" />{/key}
