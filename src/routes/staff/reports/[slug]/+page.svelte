<script lang="ts">
  import { ReportCase } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<ReportCase view={data.view} />{/key}
