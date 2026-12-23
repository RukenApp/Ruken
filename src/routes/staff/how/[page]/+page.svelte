<script lang="ts">
  import { How } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<How view={data.view} />{/key}
