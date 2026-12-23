<script lang="ts">
  import { FirstWeek } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<FirstWeek view={data.view} />{/key}
