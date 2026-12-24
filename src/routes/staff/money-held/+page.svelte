<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { HeldMoney } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<HeldMoney view={data.view} onagain={invalidateAll} />
