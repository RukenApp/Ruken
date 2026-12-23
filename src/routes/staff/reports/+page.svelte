<script lang="ts">
  import { ReportsList } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<ReportsList view={data.view} again={data.again} />{/key}
