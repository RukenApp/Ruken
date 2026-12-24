<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { MonthClose } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<MonthClose view={data.view} onagain={invalidateAll} />
