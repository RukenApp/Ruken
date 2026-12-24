<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { Desk } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#if data.shell}<Desk view={data.shell} desk={data.desk} onagain={invalidateAll} />{/if}
