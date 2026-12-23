<script lang="ts">
  import { ChildSafetyCase } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view.id}<ChildSafetyCase view={data.view} />{/key}
