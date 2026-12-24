<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { FixForm } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<FixForm view={data.view} onagain={invalidateAll} />
