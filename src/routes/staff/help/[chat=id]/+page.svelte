<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { StaffChat } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view.id}<StaffChat view={data.view} onagain={invalidateAll} />{/key}
