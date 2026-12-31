<script lang="ts">
  import { Letters } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Letters view={data.view} />
