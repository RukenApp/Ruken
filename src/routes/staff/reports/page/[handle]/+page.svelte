<script lang="ts">
  import { PageCase } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<PageCase view={data.view} />{/key}
