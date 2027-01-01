<script lang="ts">
  import { Numbers } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Numbers view={data.view} />
