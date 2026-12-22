<script lang="ts">
  import { page } from "$app/state";
  import { roomAt, StaffShell } from "../../features/staff/staff.browser.ts";
  import type { LayoutProps } from "./$types";
  let { children, data }: LayoutProps = $props();
</script>

{#if data.shell}
  <StaffShell view={data.shell} current={roomAt(page.route.id)}>{@render children()}</StaffShell>
{:else}{@render children()}{/if}
