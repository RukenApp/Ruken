<script lang="ts">
  import { page } from "$app/state";
  import { StaffShell } from "../../features/staff/staff.browser.ts";
  import type { LayoutProps } from "./$types";
  let { children, data }: LayoutProps = $props();
</script>

{#if data.shell}
  <StaffShell view={data.shell} current={page.route.id?.split("/")[2]?.replaceAll("-", "_")}>{@render children()}</StaffShell>
{:else}{@render children()}{/if}
