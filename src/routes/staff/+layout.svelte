<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { pressed, roomAt, StaffShell } from "../../features/staff/staff.browser.ts";
  import type { LayoutProps } from "./$types";
  let { children, data }: LayoutProps = $props();
  // What waits in each room is asked for beside the page and never by it, as counting it all takes longer than most pages do.
  afterNavigate(pressed);
</script>

{#if data.shell}
  <StaffShell view={data.shell} current={roomAt(page.route.id)}>{@render children()}</StaffShell>
{:else}{@render children()}{/if}
