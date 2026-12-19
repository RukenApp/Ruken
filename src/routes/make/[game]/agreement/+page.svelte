<script lang="ts">
  import { MakerDeal } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<MakerDeal slug={data.slug} />
