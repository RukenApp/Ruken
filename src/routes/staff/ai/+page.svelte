<script lang="ts">
  import { OurAi } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<OurAi view={data.view} />{/key}
