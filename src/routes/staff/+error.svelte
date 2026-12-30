<script lang="ts">
  import { page } from "$app/state";
  import { StaffError } from "../../features/staff/staff.browser.ts";
  import type { LayoutData } from "./$types";
</script>

<StaffError
  status={page.status}
  account={page.route.id === "/staff/accounts/[id=id]"}
  finds={(page.data as Partial<LayoutData>).shell?.rooms.some(({ id }) => id === "find") ?? true}
/>
