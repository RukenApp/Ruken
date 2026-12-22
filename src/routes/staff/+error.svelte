<script lang="ts">
  import { page } from "$app/state";
  import { StaffError } from "../../features/staff/staff.browser.ts";
</script>

<StaffError status={page.status} account={page.route.id === "/staff/accounts/[id=id]"} />
