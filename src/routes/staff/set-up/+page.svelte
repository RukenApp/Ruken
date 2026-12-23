<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { SetUp } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<SetUp view={data.view} onagain={invalidateAll} />
