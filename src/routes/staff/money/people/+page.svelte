<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { WhoCanBePaid } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<WhoCanBePaid view={data.view} tab={data.tab} onagain={invalidateAll} />
