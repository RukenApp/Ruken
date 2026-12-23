<script lang="ts">
  import { Practice } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<Practice view={data.view} />{/key}
