<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { DisputeCase } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<DisputeCase view={data.view} onagain={invalidateAll} />
