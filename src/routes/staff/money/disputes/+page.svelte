<script lang="ts">
  import { Disputes } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Disputes view={data.view} />
