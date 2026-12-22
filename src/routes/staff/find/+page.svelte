<script lang="ts">
  import { Find } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Find view={data.view} />
