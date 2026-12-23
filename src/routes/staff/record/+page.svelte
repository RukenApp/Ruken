<script lang="ts">
  import { Record } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<Record view={data.view} />{/key}
