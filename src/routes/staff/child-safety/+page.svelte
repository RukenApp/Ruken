<script lang="ts">
  import { ChildSafety } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<ChildSafety view={data.view} />
