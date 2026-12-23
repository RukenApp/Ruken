<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { Owner } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Owner view={data.view} onagain={invalidateAll} />
