<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { OurAi } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<OurAi view={data.view} onagain={invalidateAll} />
