<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { Payday } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Payday view={data.view} onagain={invalidateAll} />
