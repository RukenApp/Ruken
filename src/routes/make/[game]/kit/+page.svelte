<script lang="ts">
  import { KitPage } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<KitPage {...data} />
