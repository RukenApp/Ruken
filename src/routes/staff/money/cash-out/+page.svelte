<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { CashOut } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<CashOut view={data.view} onagain={invalidateAll} />
